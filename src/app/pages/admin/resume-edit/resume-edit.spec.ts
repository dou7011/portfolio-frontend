import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ResumeService } from '../../../services/resume.service';
import { ResumeEditComponent } from './resume-edit';

describe('ResumeEditComponent', () => {
  const resume = (title: string) => of({ success: true, data: { title, summary: 'summary' } });
  const failure = (status: number) => throwError(() => new HttpErrorResponse({ status }));
  let responses: Record<string, Observable<unknown>>;
  const updateResume = vi.fn();

  const create = () => {
    const fixture = TestBed.createComponent(ResumeEditComponent);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  beforeEach(() => {
    responses = { zh: resume('中文履歷'), en: resume('English resume') };
    updateResume.mockReset().mockReturnValue(of({ success: true }));
    TestBed.configureTestingModule({
      imports: [ResumeEditComponent],
      providers: [
        {
          provide: ResumeService,
          useValue: { getResumeData: (lang: string) => responses[lang], updateResume },
        },
      ],
    }).overrideComponent(ResumeEditComponent, { set: { template: '', imports: [] } });
  });

  afterEach(() => vi.restoreAllMocks());

  it('keeps editing the original language when the other one fails to load', () => {
    responses['en'] = failure(500);
    const component = create();
    component.switchLang('en');

    expect(component.currentLang).toBe('zh');
    component.onSubmit();
    expect(updateResume).toHaveBeenCalledTimes(1);
    expect(updateResume.mock.calls[0][0]).toMatchObject({ lang: 'zh', title: '中文履歷' });
  });

  it('saves to the new language after it has loaded', () => {
    const component = create();
    component.switchLang('en');
    component.onSubmit();
    expect(updateResume.mock.calls[0][0]).toMatchObject({ lang: 'en', title: 'English resume' });
  });

  it('refuses to save while loading or when nothing was loaded', () => {
    const pending = new Subject<unknown>();
    const component = create();
    responses['en'] = pending;
    component.switchLang('en');
    component.onSubmit();
    pending.error(new HttpErrorResponse({ status: 500 }));

    responses['zh'] = failure(500);
    const neverLoaded = create();
    neverLoaded.resumeForm.patchValue({ title: 'typed over an empty form' });
    neverLoaded.onSubmit();
    expect(updateResume).not.toHaveBeenCalled();
  });

  it('asks before discarding edits when switching languages', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const component = create();
    expect(component.hasUnsavedChanges()).toBe(false);

    component.addSkill();
    expect(component.hasUnsavedChanges()).toBe(true);
    component.switchLang('en');
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(component.currentLang).toBe('zh');
    expect(component.skills.length).toBe(1);
  });

  it('keeps edits after an expired session and explains how to continue', () => {
    updateResume.mockReturnValue(failure(401));
    const component = create();
    component.resumeForm.patchValue({ title: '改過的標題' });
    component.onSubmit();
    expect(component.saveError).toContain('請在新分頁登入');
    expect(component.resumeForm.value.title).toBe('改過的標題');
    expect(component.hasUnsavedChanges()).toBe(true);
  });

  it('does not overwrite edits made while a save is in progress', () => {
    const saving = new Subject<unknown>();
    updateResume.mockReturnValue(saving);
    const component = create();
    component.resumeForm.patchValue({ title: '第一版' });
    component.onSubmit();
    component.resumeForm.patchValue({ title: '第二版' });
    saving.next({ success: true });
    saving.complete();
    expect(component.resumeForm.value.title).toBe('第二版');
    expect(component.hasUnsavedChanges()).toBe(true);
  });

  it('keeps what is typed right after a successful save', () => {
    const component = create();
    const reload = new Subject<unknown>();
    responses['zh'] = reload;
    component.onSubmit();
    component.resumeForm.patchValue({ title: '儲存後才輸入' });
    reload.next({ success: true, data: { title: '中文履歷', summary: 'summary' } });

    expect(component.resumeForm.value.title).toBe('儲存後才輸入');
    expect(component.hasUnsavedChanges()).toBe(true);
  });

  it('warns before the tab is closed only while there are unsaved edits', () => {
    const component = create();
    const isBlocked = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(isBlocked()).toBe(false);
    component.addSkill();
    expect(isBlocked()).toBe(true);
    TestBed.resetTestingModule();
    expect(isBlocked()).toBe(false);
  });
});
