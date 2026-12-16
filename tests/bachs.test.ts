import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHmac } from 'node:crypto';
import { BACHS_DEFAULT_PRODUCT_ID, BACHS_LIVE_URL, BACHS_SANDBOX_URL, createBachsPaymentSchema, bachsAccessActive } from '../src/lib/bachs';
import { bachsConfig, bachsEnabled, verifyBachsSignature } from '../src/lib/bachs.server';

const id = '00000000-0000-4000-8000-000000000001';
let dir: string;
const sql = (query: string) => execFileSync('psql', ['-h', dir, '-p', '55439', '-U', 'nobody', '-d', 'postgres', '-XAt', '-v', 'ON_ERROR_STOP=1', '-c', query], { encoding: 'utf8' }).trim();
const asNobody = (command: string, args: string[]) => execFileSync('runuser', ['-u', 'nobody', '--', realpathSync(`/usr/bin/${command}`), ...args], { stdio: 'pipe' });
let started = false;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'flock-bachs-tests-'));
  execFileSync('chown', ['nobody:nogroup', dir]);
  asNobody('initdb', ['-D', join(dir, 'data'), '-A', 'trust', '--no-locale']);
  asNobody('pg_ctl', ['-D', join(dir, 'data'), '-l', join(dir, 'postgres.log'), '-o', `-k ${dir} -p 55439 -h ''`, '-w', 'start']);
  started = true;
  sql(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE TABLE profiles(id uuid PRIMARY KEY); CREATE TABLE subscribers(user_id uuid PRIMARY KEY,status text,current_period_end timestamptz,paystack_subscription_code text); CREATE SCHEMA auth; CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';`);
  const billing = readFileSync('drizzle/migrations/0002_bachs_sandbox_monthly_access.sql', 'utf8').split('CREATE EXTENSION IF NOT EXISTS pg_cron;')[0]!;
  sql(billing);
  sql(readFileSync('drizzle/migrations/0003_protect_bachs_paid_access.sql', 'utf8'));
  sql(readFileSync('drizzle/migrations/0004_repair_missing_checkout_profile.sql', 'utf8'));
}, 20000);
afterAll(() => { if (started) asNobody('pg_ctl', ['-D', join(dir, 'data'), '-m', 'immediate', '-w', 'stop']); if (dir) rmSync(dir, { recursive: true, force: true }); });
beforeEach(() => {
  sql(`TRUNCATE profiles,subscribers CASCADE; INSERT INTO profiles VALUES('${id}'); INSERT INTO subscribers VALUES('${id}','trialing',NULL,NULL,'paystack');`);
});
const row = () => JSON.parse(sql(`SELECT row_to_json(s) FROM subscribers s WHERE user_id='${id}'`));
const paid = () => sql(`INSERT INTO bachs_access(user_id,paid_through) VALUES('${id}','2099-02-01Z'); UPDATE subscribers SET payment_provider='bachs',status='active',current_period_end='2099-02-01Z' WHERE user_id='${id}';`);
const event = (suffix: string, checkout = 'chk_test') => sql(`INSERT INTO bachs_events(event_id,event_type) VALUES('evt_${suffix}','collection.succeeded'); INSERT INTO bachs_checkouts(id,user_id,request_body,checkout_id,expires_at) VALUES(gen_random_uuid(),'${id}','{}','${checkout}',now()+interval '1 hour') ON CONFLICT(checkout_id) DO NOTHING;`);
const apply = (suffix: string, checkout = 'chk_test', payment = 'ch_test') => sql(`SELECT apply_bachs_payment('evt_${suffix}','${id}','${checkout}','${payment}')`);
describe('Bachs payment rules against the real PostgreSQL functions', () => {
  it.each(['past_due', 'canceled', 'active'])('preserves Bachs dates and status on a Paystack %s update', status => {
    paid(); const previous = row();
    sql(`UPDATE subscribers SET status='${status}',payment_provider='paystack',current_period_end='2020-01-01Z' WHERE user_id='${id}'`);
    expect(row()).toEqual(previous);
  });
  it('does not let a Paystack update extend Bachs paid-through access', () => {
    paid(); const previous = row(); sql(`UPDATE subscribers SET current_period_end='2100-01-01Z' WHERE user_id='${id}'`); expect(row()).toEqual(previous);
  });
  it('leaves ordinary Paystack updates unchanged', () => {
    sql(`UPDATE subscribers SET status='active',current_period_end='2099-01-01Z' WHERE user_id='${id}'`); expect(row().status).toBe('active'); expect(row().payment_provider).toBe('paystack');
  });
  it('allows expiry of Bachs access', () => {
    sql(`INSERT INTO bachs_access(user_id,paid_through) VALUES('${id}','2020-01-01Z'); UPDATE subscribers SET payment_provider='bachs',status='canceled' WHERE user_id='${id}'`); expect(row().status).toBe('canceled');
  });
  it('extends a distinct payment by one calendar month only once', () => {
    paid(); event('one'); expect(apply('one')).toBe('processed'); const first = row(); expect(first.current_period_end).toMatch(/^2099-03-01/);
    expect(apply('one')).toBe('processed'); expect(row()).toEqual(first);
    event('duplicate'); expect(apply('duplicate')).toBe('ignored'); expect(row()).toEqual(first);
    event('two','chk_two'); expect(apply('two','chk_two','ch_two')).toBe('processed'); expect(row().current_period_end).toMatch(/^2099-04-01/);
  });
  it('blocks Bachs checkout and fulfilment for active Paystack', () => {
    sql(`UPDATE subscribers SET status='active',current_period_end='2099-01-01Z',paystack_subscription_code='sub_test' WHERE user_id='${id}'`);
    expect(() => sql(`SELECT reserve_billing_checkout('${id}','bachs',gen_random_uuid())`)).toThrow(); event('blocked'); expect(() => apply('blocked')).toThrow(); expect(row().payment_provider).toBe('paystack'); expect(sql('SELECT count(*) FROM bachs_payments')).toBe('0');
  });
  it('repairs a missing profile before creating the checkout reservation', () => {
    sql(`DELETE FROM profiles WHERE id='${id}'`); sql(`SELECT reserve_billing_checkout('${id}','bachs',gen_random_uuid())`); expect(sql(`SELECT count(*) FROM profiles WHERE id='${id}'`)).toBe('1'); expect(sql(`SELECT count(*) FROM billing_checkout_locks WHERE user_id='${id}'`)).toBe('1');
  });
  it('blocks Paystack checkout during paid Bachs access', () => { paid(); expect(() => sql(`SELECT reserve_billing_checkout('${id}','paystack',gen_random_uuid())`)).toThrow(); });
});
describe('Bachs live and sandbox configuration', () => {
  const sandbox = { BACHS_ENABLED:'true', BACHS_API_KEY:'sk_sandbox_test', BACHS_BASE_URL:BACHS_SANDBOX_URL };
  it('accepts a live key only with the live API and uses the configured product', () => {
    expect(bachsConfig({ BACHS_ENABLED:'true', BACHS_API_KEY:'sk_live_test', BACHS_BASE_URL:BACHS_LIVE_URL, BACHS_PRODUCT_ID:'prod_live_test' })).toMatchObject({ environment:'live', productId:'prod_live_test' });
  });
  it('accepts a sandbox key only with the sandbox API and falls back to the sandbox product', () => {
    expect(bachsConfig(sandbox)).toMatchObject({ environment:'sandbox', productId:BACHS_DEFAULT_PRODUCT_ID });
  });
  it('rejects live and sandbox key/URL mismatches clearly', () => {
    expect(() => bachsConfig({ ...sandbox, BACHS_API_KEY:'sk_live_test' })).toThrow('sandbox API address requires an sk_sandbox_ key');
    expect(() => bachsConfig({ BACHS_ENABLED:'true', BACHS_API_KEY:'sk_sandbox_test', BACHS_BASE_URL:BACHS_LIVE_URL })).toThrow('live API address requires an sk_live_ key');
  });
  it('requires an exact true switch and honors the sandbox fallback', () => {
    expect(bachsEnabled({ BACHS_ENABLED:'true' })).toBe(true);
    expect(bachsEnabled({ BACHS_SANDBOX_ENABLED:'true' })).toBe(true);
    expect(bachsEnabled({ BACHS_ENABLED:'TRUE' })).toBe(false);
    expect(bachsEnabled({})).toBe(false);
  });
});
describe('Bachs product and fee-inclusive payment validation', () => {
  const payment = { checkout_id:'chk_test',status:'SUCCEEDED',amount:'1000.00',currency:'NGN',product_cart:[{product_id:BACHS_DEFAULT_PRODUCT_ID,quantity:1}],metadata:{user_id:id} };
  it('accepts the selected product and rejects another product', () => {
    expect(createBachsPaymentSchema().safeParse(payment).success).toBe(true);
    expect(createBachsPaymentSchema().safeParse({...payment,product_cart:[{product_id:'prod_retired',quantity:1}]}).success).toBe(false);
    expect(createBachsPaymentSchema('prod_live_test').safeParse({...payment,product_cart:[{product_id:'prod_live_test',quantity:1}]}).success).toBe(true);
  });
  it('accepts a customer fee on top of ₦1,000 and rejects underpayment', () => {
    expect(createBachsPaymentSchema().safeParse({...payment,amount:'1032.50'}).success).toBe(true);
    expect(createBachsPaymentSchema().safeParse({...payment,amount:'999.99'}).success).toBe(false);
  });
});
it('requires an unexpired paid-through date', () => { expect(bachsAccessActive('2099-01-01Z',Date.parse('2099-01-01Z'))).toBe(false); expect(bachsAccessActive('2099-01-02Z',Date.parse('2099-01-01Z'))).toBe(true); });
it('verifies raw signatures, rotation and freshness', async () => {
  const timestamp = '1800000000'; const raw = new TextEncoder().encode('{"id":"evt_test"}'); const secret = 'unit-test-signing-key';
  const signature = createHmac('sha256',secret).update(`${timestamp}.`).update(raw).digest('hex');
  const headers = new Headers({'x-bachs-signature-v2':`t=${timestamp},v1=${'0'.repeat(64)},v1=${signature}`});
  expect(await verifyBachsSignature(raw,headers,secret,Number(timestamp)*1000)).toBe(true);
  expect(await verifyBachsSignature(new TextEncoder().encode('{}'),headers,secret,Number(timestamp)*1000)).toBe(false);
  expect(await verifyBachsSignature(raw,headers,secret,(Number(timestamp)+301)*1000)).toBe(false);
  expect(await verifyBachsSignature(raw,new Headers({'x-bachs-timestamp':timestamp,'x-bachs-signature':signature}),secret,Number(timestamp)*1000)).toBe(true);
});
