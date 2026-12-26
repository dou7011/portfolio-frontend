import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import { SafeHtmlPipe } from './safe-html.pipe';

describe('SafeHtmlPipe', () => {
  const render = (value: string): HTMLElement => {
    const pipe = new SafeHtmlPipe(TestBed.inject(DomSanitizer));
    const host = document.createElement('div');
    host.innerHTML = pipe.transform(value) as string;
    return host;
  };

  it('restores breakable spaces between words stored as &nbsp;', () => {
    const host = render('<p>Adaptive&nbsp;Cards,&nbsp;Microsoft\u00a0Planner</p>');
    expect(host.textContent).toBe('Adaptive Cards, Microsoft Planner');
  });

  it('keeps the width of consecutive spaces', () => {
    const host = render('<p>a&nbsp;&nbsp;&nbsp;b</p>');
    expect(host.textContent).toBe('a\u00a0\u00a0 b');
  });

  it('keeps blank lines visible', () => {
    const host = render('<p>a</p><p>&nbsp;</p><p><br></p><p>b</p>');
    const blanks = host.querySelectorAll('p.ql-blank');
    expect(blanks.length).toBe(2);
    expect(blanks[0].textContent).toBe('\u00a0');
  });

  it('removes scripts and event handlers', () => {
    const host = render('<p onclick="alert(1)">x</p><script>alert(1)</script>');
    expect(host.innerHTML).toBe('<p>x</p>');
  });
});
