import {test} from 'node:test'
import assert from 'node:assert/strict'
import {renderBudget,transferBudget} from '../build/budget.js'

test('render budgets allow for larger frames without unbounded jobs',()=>{
  assert.equal(renderBudget(960,96,'quality'),300_000)
  assert.equal(renderBudget(2508,2508,'quality'),960_000)
  assert.equal(renderBudget(2508,2508,'fast'),330_000)
  assert.equal(renderBudget(3839,3839,'quality'),1_920_000)
  assert.equal(renderBudget(4000,4000,'grade'),300_000)
  assert.equal(renderBudget(2508,2508,'classic'),300_000)
  assert.equal(renderBudget(2508,2508,'turbo'),180_000)
})

test('I/O budget grows with the total transferred bytes',()=>{
  assert.equal(transferBudget(160,90,'grade'),94000)
  assert.equal(transferBudget(4000,4000,'grade'),602000)
  assert.equal(transferBudget(960,96,'turbo'),transferBudget(960,96,'classic'))
  assert(transferBudget(960,540,'fast')>transferBudget(960,540,'grade'))
})
