import { test, expect } from 'bun:test';
import { suggestOnline } from '../src/lib/onlineSuggestion';
test('3.5 average or higher is suggested online',()=>{expect(suggestOnline(3.5,undefined,3.5)).toBe(true);expect(suggestOnline(3.49,undefined,3.5)).toBe(false);});
test('talks are not suggested online',()=>{expect(suggestOnline(4.2,'oral',3.5)).toBe(false);});
