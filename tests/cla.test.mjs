import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import test from 'node:test'
import assert from 'node:assert/strict'

test('CLA workflow accepts an explicit visible agreement from the PR template',()=>{
  const template=readFileSync('.github/pull_request_template.md','utf8')
  const workflow=readFileSync('.github/workflows/cla.yml','utf8')
  const program=workflow.split("node <<'NODE'\n")[1].split('\n          NODE')[0]
  assert.match(workflow,/permissions: \{\}/)
  assert.match(template,/^- \[ \] I agree to the Contributor License Agreement in CLA\.md$/m)
  const body=template.replace('- [ ] I agree','- [x] I agree')
  for (const [input,status] of [[template,1],[body,0],[body.replace('[x]','[X]'),0],['<!--\n'+body.split('Contributor License Agreement\n').at(-1)+'\n-->',1],['',1]]) {
    const run=spawnSync(process.execPath,['-e',program],{env:{PR_BODY:input},encoding:'utf8'})
    assert.equal(run.status,status,run.stderr)
  }
})
