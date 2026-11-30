import { DecimalPipe } from '@angular/common';
import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { listPageQuery, readListPage } from '../../../../core/list-page';
import { fetchAllPages } from '../../../../core/models/page';
import { isUnreachable, unreachable } from '../../../../core/outage';
import { EmptyState, noSearchResults } from '../../../../shared/empty-state/empty-state';
import { Toast, ToastTone } from '../../../../shared/toast/toast';
import { Shell } from '../../../../shell/shell';
import { planIcons } from '../../icons';
import { Plan } from '../../models/plan';
import { apiErrorStatus, problemDetail } from '../../validation/plan-errors';
import { deletePlan, getPlans } from '../../services/plan-api';

@Component({
  selector: 'app-plan-list',
  imports: [Shell, RouterLink, NgIcon, DecimalPipe, EmptyState, Toast],
  providers: [planIcons],
  templateUrl: './plan-list.html',
  styleUrl: './plan-list.css',
})
export class PlanList {
  protected readonly noSearchResults = noSearchResults;
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly removeDialog = viewChild<ElementRef<HTMLDialogElement>>('removeDialog');
  protected readonly pageSize = 8;
  protected readonly skeleton = [1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly plans = signal<Plan[] | null>(null);
  protected readonly failed = signal('');
  protected readonly searching = signal(false);
  protected readonly query = signal('');
  protected readonly page = signal(readListPage(this.route.snapshot.queryParamMap.get('page')));
  protected readonly totalPages = signal(1);
  protected readonly listPageQuery = listPageQuery;
  protected readonly toast = signal<{ message: string; tone: ToastTone } | null>(null);
  protected readonly removing = signal<Plan | null>(null);
  protected readonly deleting = signal(false);
  protected readonly unreachable = unreachable;

  protected readonly matches = computed(() => this.plans() ?? []);
  protected readonly pageCount = computed(() => Math.max(1, this.totalPages()));
  protected readonly pages = computed(() => Array.from({ length: this.pageCount() }, (_, index) => index + 1));
  protected readonly visible = computed(() => this.matches());

  constructor() {
    const notice = this.router.getCurrentNavigation()?.extras.state?.['notice'];
    if (typeof notice === 'string') this.showToast(notice, 'success');
    void this.load();
  }

  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  private loadSeq = 0;
  private allItems: Plan[] | null = null;

  protected search(event: Event) {
    this.clearToast();
    this.query.set((event.target as HTMLInputElement).value);
    this.setPage(1);
    void this.load({ resetPage: true });
  }

  protected clearSearch() {
    this.clearToast();
    clearTimeout(this.searchTimer);
    this.query.set('');
    this.setPage(1);
    void this.load({ resetPage: true });
    document.getElementById('buscar')?.focus();
  }

  protected go(next: number) {
    const page = Math.min(this.pageCount(), Math.max(1, next));
    if (page === this.page()) return;
    this.setPage(page);
    void this.load();
    const heading = document.querySelector('main.content')?.querySelector<HTMLElement>('h1');
    const scroller = heading?.closest('.content');
    const behavior: ScrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (scroller instanceof HTMLElement) scroller.scrollTo({ top: 0, behavior });
    else window.scrollTo({ top: 0, behavior });
    heading?.focus({ preventScroll: true });
  }

  private setPage(page: number) {
    this.page.set(page);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: listPageQuery(page),
      replaceUrl: true,
    });
  }

  protected askRemove(plan: Plan) {
    this.removing.set(plan);
    this.clearToast();
    const dialog = this.removeDialog()?.nativeElement;
    if (typeof dialog?.showModal === 'function') dialog.showModal();
  }

  protected async confirmRemove() {
    const plan = this.removing();
    if (!plan || this.deleting()) return;
    this.clearToast();
    this.deleting.set(true);
    try {
      await deletePlan(plan.id);
      this.allItems = null;
      await this.load();
      this.showToast(`Plan «${plan.name}» eliminado.`, 'success');
    } catch (error) {
      if (apiErrorStatus(error) === 401) {
        await this.router.navigateByUrl('/login');
      } else if (!isUnreachable(error)) {
        const status = apiErrorStatus(error);
        this.showToast(
          status === 404
            ? 'Este plan ya no existe.'
            : status === 409
              ? 'Este plan está en uso por contratos o plantillas.'
              : 'No se pudo eliminar el plan.',
          status === 409 ? 'warning' : 'danger',
        );
      }
    } finally {
      this.deleting.set(false);
      this.removeDialog()?.nativeElement.close();
    }
  }

  protected clearToast() {
    this.toast.set(null);
  }

  private showToast(message: string, tone: ToastTone) {
    this.toast.set(null);
    queueMicrotask(() => this.toast.set({ message, tone }));
  }

  private async load(options: { resetPage?: boolean } = {}) {
    const seq = ++this.loadSeq;
    this.failed.set('');
    this.searching.set(true);
    const page = options.resetPage ? 1 : this.page();
    if (options.resetPage) this.page.set(1);
    const q = this.query().trim().toLowerCase();
    try {
      if (q) {
        this.allItems ??= await fetchAllPages(getPlans);
        if (seq !== this.loadSeq) return;
        const filtered = this.allItems.filter((p) => p.name.toLowerCase().includes(q));
        this.totalPages.set(Math.max(1, Math.ceil(filtered.length / this.pageSize)));
        const clamped = Math.min(page, this.pageCount());
        if (clamped !== page) this.setPage(clamped);
        const start = (clamped - 1) * this.pageSize;
        this.plans.set(filtered.slice(start, start + this.pageSize));
      } else {
        const response = await getPlans(page - 1);
        if (seq !== this.loadSeq) return;
        this.totalPages.set(Math.max(1, response.totalPages || 1));
        const clamped = Math.min(page, this.pageCount());
        if (clamped !== page) {
          this.page.set(clamped);
          void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: listPageQuery(clamped),
            replaceUrl: true,
          });
          const retry = await getPlans(clamped - 1);
          if (seq !== this.loadSeq) return;
          this.plans.set(retry.content);
          this.totalPages.set(Math.max(1, retry.totalPages || 1));
        } else {
          this.plans.set(response.content);
        }
      }
    } catch (error) {
      if (seq !== this.loadSeq) return;
      if (apiErrorStatus(error) === 401) {
        await this.router.navigateByUrl('/login');
      } else if (!isUnreachable(error)) {
        this.failed.set(problemDetail(error) || 'No se pudieron cargar los planes.');
      }
    } finally {
      if (seq === this.loadSeq) this.searching.set(false);
    }
  }
}
