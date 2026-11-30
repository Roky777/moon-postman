import test from 'node:test';
import assert from 'node:assert/strict';
import {MISSIONS, mission, moonPhoto, openSurvey, sendPostcard} from '../src/mission.js';

test('the campaign begins with a field briefing',()=>{
  assert.equal(mission().phase,'field-brief');
  assert.deepEqual(mission().photos,[]);
});

test('Moon photos require reaching each landmark and occur once per visit',()=>{
  for(const [index,expedition] of MISSIONS.entries()){
    const run=mission(index);
    run.phase='moon';
    assert.equal(openSurvey(run),false);
    for(const landmark of [...expedition.sites].reverse()){
      run.position=landmark.approach;
      assert.equal(moonPhoto(run),null);
      assert.equal(openSurvey(run),true);
      assert.equal(moonPhoto(run)?.id,landmark.id);
      assert.equal(moonPhoto(run),null);
      run.phase='moon';
    }
    assert.equal(sendPostcard(run),false);
    run.position=.5;
    assert.equal(sendPostcard(run),true);
    assert.equal(sendPostcard(run),false);
    assert.deepEqual(run.photos,[...expedition.sites].reverse().map(site=>site.id));
  }
});
