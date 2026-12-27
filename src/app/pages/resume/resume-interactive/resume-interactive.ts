import { AfterViewInit, ChangeDetectionStrategy, Component, DestroyRef, HostListener, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { retry, timeout } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiError } from '../../../models/api.interface';
import { ResumeData } from '../../../models/resume.interface';
import { ResumeService } from '../../../services/resume.service';
import { SafeHtmlPipe } from '../../../pipes/safe-html.pipe';
import { QuillStylesComponent } from '../../../components/quill-styles/quill-styles.component';
import { LoadingIndicatorComponent } from '../../../components/loading-indicator/loading-indicator';
import { ResumeLoadErrorComponent } from '../../../components/resume-load-error/resume-load-error';
import { ResumeLang, injectResumeLang } from '../resume-lang';

@Component({
  selector: 'app-resume-interactive',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [CommonModule, RouterLink, SafeHtmlPipe, QuillStylesComponent, LoadingIndicatorComponent, ResumeLoadErrorComponent],
  templateUrl: './resume-interactive.html',
  styleUrl: './resume-interactive.css',
})
export class ResumeInteractiveComponent implements OnInit, AfterViewInit {
  private resumeService = inject(ResumeService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly resumeLang = injectResumeLang();
  private requestVersion = 0;
  private mouseGlow: HTMLElement | null = null;
  public resumeData = signal<ResumeData | null>(null);
  public errorMessage = signal('');
  public isLoading = signal(false);
  public currentLang = signal<ResumeLang>('zh');

  public uiText() {
    return this.currentLang() === 'zh'
      ? {
          badge: '系統架構與全端開發',
          experience: '工作經歷',
          technical: '技術棧',
          education: '學歷',
          certifications: '專業證照',
          projects: '專案作品',
          loading: '載入履歷資料中...',
          fallback: '載入資料失敗，請稍後再試。',
          formalLink: '切換到制式履歷',
          exportPdfLabel: '匯出 PDF',
        }
      : {
          badge: 'System Architecture & Full-Stack',
          experience: 'EXPERIENCE',
          technical: 'TECHNICAL ARSENAL',
          education: 'EDUCATION',
          certifications: 'CERTIFICATIONS',
          projects: 'PROJECTS',
          loading: 'Loading resume data...',
          fallback: 'Failed to load data. Please try again later.',
          formalLink: 'View formal resume',
          exportPdfLabel: 'Export PDF',
        };
  }

  ngOnInit(): void {
    this.resumeLang.lang$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((lang) => {
      this.currentLang.set(lang);
      this.fetchResumeData(lang);
    });
  }

  ngAfterViewInit(): void {
    this.observeRevealElements();
  }

  toggleLang(): void {
    this.resumeLang.change(this.currentLang() === 'zh' ? 'en' : 'zh');
  }

  retryLoadResume(): void {
    this.fetchResumeData(this.currentLang());
  }

  formatEducationEndDate(endDate: string): string {
    return endDate?.trim() || (this.currentLang() === 'en' ? 'Present' : '至今');
  }

  private observeRevealElements(): void {
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0, rootMargin: '0px 0px 15% 0px' }
    );

    document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
  }

  private fetchResumeData(lang: ResumeLang): void {
    const requestVersion = ++this.requestVersion;
    this.isLoading.set(true);
    this.resumeData.set(null);
    this.errorMessage.set('');

    this.resumeService
      .getResumeData(lang)
      .pipe(
        timeout(8000),
        retry({ count: 2, delay: 500 }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (res) => {
          if (requestVersion !== this.requestVersion) return;
          this.resumeData.set(res?.data ?? null);

          if (!this.resumeData()) {
            this.errorMessage.set(
              lang === 'en'
                ? 'Currently no English resume data is available. Please try again later.'
                : '目前沒有履歷資料，請稍後再試。'
            );
          }

          this.isLoading.set(false);
          requestAnimationFrame(() => this.observeRevealElements());
        },
        error: (err: HttpErrorResponse) => {
          if (requestVersion !== this.requestVersion) return;
          console.error('API 呼叫失敗：', err);
          const apiError = err.error as ApiError | undefined;
          this.errorMessage.set(
            apiError?.message ??
              (lang === 'en'
                ? 'Unable to load the English resume. Please check the API service.'
                : '無法連線到伺服器，請確認後端 API 是否已啟動。')
          );
          this.isLoading.set(false);
        },
      });
  }

  @HostListener('window:mousemove', ['$event'])
  onWindowMouseMove(event: MouseEvent): void {
    this.mouseGlow ??= document.querySelector<HTMLElement>('.mouse-glow');
    const glow = this.mouseGlow;
    if (!glow) {
      return;
    }

    requestAnimationFrame(() => {
      glow.style.setProperty('--cursor-x', `${event.clientX}px`);
      glow.style.setProperty('--cursor-y', `${event.clientY}px`);
    });
  }

  onCardMouseMove(event: MouseEvent, card: HTMLElement): void {
    const rect = card.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    card.style.setProperty('--mouse-x', `${x}px`);
    card.style.setProperty('--mouse-y', `${y}px`);
  }

  onCardMouseLeave(card: HTMLElement): void {
    card.style.setProperty('--mouse-x', '-100%');
    card.style.setProperty('--mouse-y', '-100%');
  }
}
