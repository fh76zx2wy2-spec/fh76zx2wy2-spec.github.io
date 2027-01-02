import { describe, expect, it } from 'vitest';
import { EX3D_IDS } from '../ids';
import { SPECS } from '../specs';
import { MACHINES } from '../../data/machines';

describe('شرح ثلاثي الأبعاد', () => {
  it('قائمة المعرّفات مطابقة للتعريفات', () => {
    expect([...EX3D_IDS].sort()).toEqual(Object.keys(SPECS).sort());
  });
  it('كل تعريف يخص جهازًا موجودًا وله أخطاء شائعة', () => {
    for (const [id, s] of Object.entries(SPECS)) {
      expect(MACHINES[id], id).toBeTruthy();
      expect(s.mistakes.length, id).toBeGreaterThan(0);
      expect(s.primary.length, id).toBeGreaterThan(0);
    }
  });
});
