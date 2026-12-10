import test from 'node:test';
import assert from 'node:assert/strict';
import {attributedDialogue,characterDialogue} from '../src/cast-dialogue.js';
import {characterRole} from '../src/anidb.js';
test('ASS only counts named dialogue events, not comments or unsigned captions',()=>{
 const text='[Events]\nFormat: Layer, Start, End, Style, Name, Text\nDialogue: 0,0,1,Default,Anya Forger,Hello, world\nDialogue: 0,1,2,Default,Anya Forger,Again\nDialogue: 0,2,3,Default,,Unknown\nComment: 0,3,4,Default,Loid Forger,Ignored';
 const counts=attributedDialogue(text,'ass');assert.equal(counts.get('anya forger'),2);assert.equal(counts.size,1);
});
test('VTT voice labels count one cue per speaker, plain SRT is not attributed',()=>{
 const counts=attributedDialogue('WEBVTT\n\n00:00.000 --> 00:01.000\n<v Loid Forger>Hi</v> <v Loid Forger>there</v>\n\n00:01.000 --> 00:02.000\n<v Anya Forger>Hi</v>','vtt');
 assert.equal(counts.get('forger loid'),1);assert.equal(counts.get('anya forger'),1);assert.equal(attributedDialogue('1\n00:00 --> 00:01\nAnya: Hi','srt').size,0);
});
test('Only unambiguous aliases match; missing speech evidence is unknown',()=>{
 const counts=new Map([['anya forger',2],['shared',4]]);
 const result=characterDialogue([{id:1,name:'Forger Anya',aliases:['Shared']},{id:2,name:'Loid Forger',aliases:['Shared']}],counts);
 assert.deepEqual([...result],[[1,2]]);
});
test('Role ranks follow source metadata, missing role is not a cameo',()=>{
 assert.equal(characterRole('main character in').rank,0);assert.equal(characterRole('secondary cast in').rank,1);assert.equal(characterRole('cameo appearance in').rank,2);assert.equal(characterRole('').rank,3);
});
