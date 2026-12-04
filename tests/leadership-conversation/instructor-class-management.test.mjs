import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const migration = new URL('../../supabase/migrations/20261204193133_l101_class_management.sql', import.meta.url);

const owner = '10000000-0000-0000-0000-000000000001';
const other = '10000000-0000-0000-0000-000000000002';
const outsider = '10000000-0000-0000-0000-000000000003';
const classId = '20000000-0000-0000-0000-000000000001';
const otherClassId = '20000000-0000-0000-0000-000000000002';

test('class management authorizes the instructor, preserves setup on clear, and cascades class deletion', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create function auth.uid() returns uuid language sql stable
        as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create table l101_live_instructors (user_id uuid primary key);
      create table l101_live_classes (
        id uuid primary key, instructor_id uuid not null, code text not null,
        scenario_id text not null, is_open boolean not null, assignment_mode text not null
      );
      create table l101_live_participants (
        id uuid primary key, class_id uuid references l101_live_classes on delete cascade
      );
      create table l101_live_responses (
        id uuid primary key, participant_id uuid references l101_live_participants on delete cascade,
        observation_index int not null, submitted_text text, option_index int, rating text, observer_comment text
      );
      create table l101_live_response_history (
        participant_id uuid references l101_live_participants on delete cascade,
        observation_index int, response_id uuid, event_kind text,
        submitted_text text, option_index int, rating text, observer_comment text
      );
      create table l101_live_story_runs (
        participant_id uuid references l101_live_participants on delete cascade
      );
      create table l101_live_injects (class_id uuid references l101_live_classes on delete cascade);
      create table l101_live_messages (
        class_id uuid references l101_live_classes on delete cascade,
        participant_id uuid references l101_live_participants on delete cascade
      );
      create table l101_live_notifications (
        class_id uuid references l101_live_classes on delete cascade,
        participant_id uuid references l101_live_participants on delete cascade
      );
      alter table l101_live_classes enable row level security;
      alter table l101_live_participants enable row level security;
    `);
    await db.exec(await readFile(migration, 'utf8'));
    await db.exec(`
      create trigger l101_audit_response_versions after insert or update or delete on l101_live_responses
        for each row execute function public.l101_record_response_history();
      insert into l101_live_instructors values ('${owner}'), ('${other}');
      insert into l101_live_classes values
        ('${classId}', '${owner}', 'CLEAR1', 'scenario-one', true, 'hold'),
        ('${otherClassId}', '${other}', 'OTHER1', 'scenario-two', false, 'default');
      insert into l101_live_participants values
        ('30000000-0000-0000-0000-000000000001', '${classId}'),
        ('30000000-0000-0000-0000-000000000002', '${otherClassId}');
      insert into l101_live_responses values
        ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 0, 'A response', null, null, null),
        ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', 0, 'Other response', null, null, null);
      insert into l101_live_story_runs select id from l101_live_participants;
      insert into l101_live_injects values ('${classId}'), ('${otherClassId}');
      insert into l101_live_messages select class_id, id from l101_live_participants;
      insert into l101_live_notifications values ('${classId}', null), ('${otherClassId}', null);

      -- A regular checkpoint reopen should still leave an audit record.
      delete from l101_live_responses where id = '40000000-0000-0000-0000-000000000001';
      insert into l101_live_responses values
        ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000001', 0, 'Another response', null, null, null);
    `);
    const count = async table => (await db.query(`select count(*)::int as total from ${table}`)).rows[0].total;
    const manage = (target, action, confirmation) =>
      db.query('select public.l101_manage_class($1, $2, $3)', [target, action, confirmation]);
    const authenticate = id => db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    assert.equal((await db.query("select count(*)::int as total from l101_live_response_history where event_kind = 'reopened'")).rows[0].total, 1);

    await db.exec('set role anon');
    await assert.rejects(manage(classId, 'clear', 'CLEAR'), { code: '42501' });
    await db.exec('set role authenticated');
    await authenticate(outsider);
    await assert.rejects(manage(classId, 'clear', 'CLEAR'), /Instructor authorization required/);
    await authenticate(owner);
    await assert.rejects(manage(otherClassId, 'delete', 'DELETE'), /Classroom not found or you do not own it/);
    await assert.rejects(manage(classId, 'delete', 'CLEAR'), /Type DELETE to confirm/);
    await assert.rejects(manage(classId, null, 'CLEAR'), /Unknown class action/);
    await db.exec('reset role');
    assert.equal(await count('l101_live_participants'), 2);

    await db.exec('set role authenticated');
    await manage(classId, 'clear', 'CLEAR');
    await db.exec('reset role');
    const setup = await db.query('select code, scenario_id, is_open, assignment_mode from l101_live_classes where id = $1', [classId]);
    assert.deepEqual(setup.rows, [{code:'CLEAR1', scenario_id:'scenario-one', is_open:true, assignment_mode:'hold'}]);
    for (const table of ['participants','responses','response_history','injects','messages','notifications','story_runs']) {
      assert.equal(await count('l101_live_'+table), 1, `preserve only the other class's ${table}`);
    }

    await db.exec(`
     insert into l101_live_participants values ('30000000-0000-0000-0000-000000000003', '${classId}');
     insert into l101_live_responses values
       ('40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000003', 0, 'New cohort', null, null, null);
     set role authenticated;
    `);
    await manage(classId, 'delete', 'DELETE');
    await db.exec('reset role');
    assert.equal(await count('l101_live_classes'), 1);
    assert.equal(await count('l101_live_participants'), 1);
    assert.equal(await count('l101_live_responses'), 1);
    assert.equal(await count('l101_live_response_history'), 1);
  } finally {
    await db.close();
  }
});
