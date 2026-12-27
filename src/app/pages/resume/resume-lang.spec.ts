import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ResumeService } from '../../services/resume.service';
import { ResumeFormalComponent } from './resume-formal/resume-formal';
import { ResumeInteractiveComponent } from './resume-interactive/resume-interactive';

@Component({ template: '' })
class HomeStub {}

describe('résumé language', () => {
  const sections = { skills: [], experience: [], education: [], certifications: [], projects: [] };
  const getResumeData = vi.fn((lang: string) =>
    of({ success: true, data: { title: `resume ${lang}`, summary: '', ...sections } }),
  );

  beforeEach(() => {
    getResumeData.mockClear();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
      },
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: HomeStub },
          { path: 'resume', component: ResumeInteractiveComponent },
          { path: 'resume-formal', component: ResumeFormalComponent },
        ]),
        { provide: ResumeService, useValue: { getResumeData } },
      ],
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  const click = async (harness: RouterTestingHarness, selector: string) => {
    (harness.routeNativeElement!.querySelector(selector) as HTMLElement).click();
    await harness.fixture.whenStable();
    harness.detectChanges();
  };

  it('stays in English when going back from the formal résumé', async () => {
    const harness = await RouterTestingHarness.create('/resume');
    TestBed.inject(Router).setUpLocationChangeListener(); // 讓測試也會處理瀏覽器上一頁
    const location = TestBed.inject(Location);
    await click(harness, '.lang-switch');
    expect(location.path()).toBe('/resume?lang=en');

    await click(harness, '.formal-link');
    expect(location.path()).toBe('/resume-formal?lang=en');

    location.back();
    await vi.waitFor(() => {
      harness.detectChanges();
      const link = harness.routeNativeElement!.querySelector('.formal-link');
      expect(link?.textContent).toContain('View formal resume');
    });
    expect(location.path()).toBe('/resume?lang=en');
    expect(getResumeData).toHaveBeenLastCalledWith('en');
  });

  it.each(['/resume', '/resume-formal'])('loads each language once on %s', async (url) => {
    const harness = await RouterTestingHarness.create(url);
    await click(harness, '.lang-switch');
    await click(harness, '.lang-switch');
    expect(getResumeData.mock.calls.map(([lang]) => lang)).toEqual(['zh', 'en', 'zh']);
    expect(TestBed.inject(Location).path()).toBe(url);
  });
});
