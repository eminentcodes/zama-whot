import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { canMatch, faceCodes, readFace, seatEdge, wildFace } from '../lib/whot-pack.js';
import { currentEdition, firstVisit, houseEdition, notes, pocketNote, utcDay } from '../lib/house-notes.mjs';
import { finalizedEdition } from '../lib/house-edition.mjs';
import { roomNumber, roomResponse } from '../lib/whot-table.mjs';

test('the encrypted shoe starts with exactly the printed 54-card pack',async()=>{
  const source=await readFile(new URL('../contracts/WhotShoe.sol',import.meta.url),'utf8');
  assert.deepEqual([...Buffer.from(source.match(/PACK = hex"([a-f0-9]+)"/)[1],'hex')],faceCodes);
  assert.equal(faceCodes.length,54);assert.equal(faceCodes.filter(face=>face===wildFace).length,5);
  assert.equal(readFace(19).suit,'Triangle');assert.equal(readFace(wildFace).rank,20);
});

test('every packed swap removes exactly the chosen card and the accepted draws divide evenly',()=>{
  for(let size=1;size<=54;++size){
    const domain=1n<<64n, bound=BigInt(size);assert.equal((domain-domain%bound)%bound,0n);
    const words=Array(7).fill(0n);faceCodes.slice(0,size).forEach((face,slot)=>{words[slot>>3]|=BigInt(face)<<BigInt((slot%8)*8);});
    const read=(bag,slot)=>Number((bag[slot>>3]>>BigInt((slot%8)*8))&255n);
    for(let slot=0;slot<size;++slot){
      const patched=words.slice(), expected=faceCodes.slice(0,size);
      const dealt=read(words,slot);assert.equal(dealt,expected[slot]);
      patched[slot>>3]^=BigInt(dealt^read(words,size-1))<<BigInt((slot%8)*8);expected[slot]=expected[size-1];expected.pop();
      assert.deepEqual(Array.from({length:size-1},(_,position)=>read(patched,position)),expected);
    }
  }
});

test('called shapes, rank matches and relative seats match the house rules',()=>{
  assert.ok(canMatch(23,7,0));assert.ok(canMatch(2,7,0));assert.ok(!canMatch(18,7,0));assert.ok(canMatch(wildFace,7,0));
  assert.ok(canMatch(69,wildFace,4));assert.ok(!canMatch(2,wildFace,4));
  for(const seats of [2,4])for(let player=0;player<seats;++player){
    assert.equal(seatEdge(player,player,seats),'south');assert.equal(seatEdge((player+seats/2)%seats,player,seats),'north');
    assert.equal(new Set(Array.from({length:seats},(_,index)=>seatEdge(index,player,seats))).size,seats);
  }
});

test('an informational note is taken once per UTC day; there is no synthetic proof',async()=>{
  const day=utcDay(Date.UTC(2026,11,10,23,59,59,999));assert.equal(utcDay(Date.UTC(2026,11,11)),day+1);assert.equal(notes.length,8);
  const note=houseEdition(day);assert.equal(note.receipt,null);assert.deepEqual(await firstVisit(note,day),note);assert.equal(await firstVisit(note,day),null);
  assert.equal(pocketNote(day+1),null);assert.ok(await firstVisit(note,day+1));assert.ok(!currentEdition({...note,index:8},day));
  assert.equal(await finalizedEdition({editions:async()=>({publishedBlock:0n})},day),null);
});

test('room routes reject invalid identifiers without contacting a wallet or chain',async()=>{
  for(const id of ['0','-1','01','a','1'.repeat(21)]){assert.equal(roomNumber(id),false);assert.equal((await roomResponse(id)).status,404);}
});
