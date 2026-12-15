import test from "node:test";
import assert from "node:assert/strict";
import {correlation,dailyReturns} from "../src/comparison";
test("daily correlations require matching date pairs and variation",()=>{
  const make=(days:number[],levels:number[])=>dailyReturns(days.map((d,i)=>({day:"2026-12-0"+d,close:levels[i]})));
  const a=make([1,2,3],[10,11,10]);
  assert.equal(correlation(a,a),1);
  assert.equal(correlation(a,make([1,3],[12,13])),null);
  assert.equal(correlation(a,make([1,2,3],[10,10,10])),null);
});
