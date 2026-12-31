import {test} from 'node:test'
import assert from 'node:assert/strict'
import {renderBudget} from '../build/budget.js'

test('render budgets allow for larger frames without unbounded jobs',()=>{
  assert.equal(renderBudget(960,96,'quality'),300_000)
  assert.equal(renderBudget(2508,2508,'quality'),960_000)
  assert.equal(renderBudget(2508,2508,'fast'),330_000)
  assert.equal(renderBudget(3839,3839,'quality'),1_920_000)
  assert.equal(renderBudget(4000,4000,'grade'),300_000)
  assert.equal(renderBudget(2508,2508,'classic'),300_000)
})
