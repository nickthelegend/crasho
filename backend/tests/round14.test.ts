import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rivalPace,canLockHere } from '../server/src/bots.ts';
import { MAP } from '../sdk/src/index.ts';

test('new runners get one rival trip, steady progress unlocks a race', () => {
  const start=rivalPace(30,0,0,0), idle=rivalPace(300,0,0,0), race=rivalPace(300,8,1200,3);
  assert.equal(start.trips,1);
  assert.equal(start.upgrades,1);
  assert.equal(idle.trips,4);
  assert.equal(idle.upgrades,5);
  assert.equal(race.trips,14);
  assert.equal(race.upgrades,8);
  assert(race.points>idle.points);
});
test('bot locks require the confirmed avatar inside its own circle',()=>{
  for(const [i,center] of MAP.bases.entries()){
    assert(canLockHere([...center],i));
    assert(!canLockHere([...center],(i+1)%8));
    assert(!canLockHere([0,0],i));
  }
});
