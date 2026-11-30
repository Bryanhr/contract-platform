import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { listPageQuery, readListPage } from '../../../../core/list-page';
import { fetchAllPages } from '../../../../core/models/page';
import { isUnreachable, unreachable } from '../../../../core/outage';
import { EmptyState, noSearchResults } from '../../../../shared/empty-state/empty-state';
import { Toast, ToastTone } from '../../../../shared/toast/toast';
import { Shell } from '../../../../shell/shell';
import { customerIcons } from '../../icons';
import { Client } from '../../models/client';
import { getCustomers } from '../../services/customer-api';
import { deleteCustomer } from '../../services/customer-api';

@Component({
  selector: 'app-customer-list',
  imports: [Shell, RouterLink, NgIcon, EmptyState, Toast],
  providers: [customerIcons],
  templateUrl: './customer-list.html',
  styleUrl: './customer-list.css',
})
export class CustomerList {
  protected readonly noSearchResults = noSearchResults;
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly removeDialog = viewChild<ElementRef<HTMLDialogElement>>('removeDialog');
  protected readonly pageSize = 8;
  protected readonly skeleton = [1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly customers = signal<Client[] | null>(null);
  protected readonly failed = signal(false);
  protected readonly searching = signal(false);
  protected readonly query = signal('');
  protected readonly page = signal(readListPage(this.route.snapshot.queryParamMap.get('page')));
  protected readonly totalPages = signal(1);
  protected readonly totalElements = signal(0);
  protected readonly listPageQuery = listPageQuery;
  protected readonly toast = signal<{ message: string; tone: ToastTone } | null>(null);
  protected readonly removing = signal<Client | null>(null);
  protected readonly deleting = signal(false);
  protected readonly unreachable = unreachable;

  protected readonly matches = computed(() => this.customers() ?? []);
  protected readonly pageCount = computed(() => Math.max(1, this.totalPages()));
  protected readonly pages = computed(() => Array.from({ length: this.pageCount() }, (_, index) => index + 1));
  protected readonly visible = computed(() => this.matches());

  constructor() {
    const notice = this.router.getCurrentNavigation()?.extras.state?.['notice'];
    if (typeof notice === 'string') this.showToast(notice, 'success');
    void this.load();
    void this.prefetchAll().catch(() => undefined);
  }

  private searchTimer: ReturnType<typeof setTimeout> | undefined;
  private loadSeq = 0;
  private allItems: Client[] | null = null;
  private allItemsPromise: Promise<Client[]> | null = null;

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

  protected askRemove(client: Client) {
    this.removing.set(client);
    this.clearToast();
    const dialog = this.removeDialog()?.nativeElement;
    if (typeof dialog?.showModal === 'function') dialog.showModal();
  }

  protected async confirmRemove() {
    const client = this.removing();
    if (!client || this.deleting()) return;
    this.clearToast();
    this.deleting.set(true);
    try {
      await deleteCustomer(client.id);
      this.allItems = null;
      this.allItemsPromise = null;
      await this.load();
      void this.prefetchAll().catch(() => undefined);
      this.showToast(`Cliente «${client.empresa}» eliminado.`, 'success');
    } catch (error) {
      if (!isUnreachable(error)) {
        const status = typeof error === 'object' && error && 'status' in error ? error.status : 0;
        this.showToast(
          status === 409
            ? `${client.empresa} tiene contratos asociados.`
            : `No se pudo eliminar a ${client.empresa}.`,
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

  private prefetchAll() {
    this.allItemsPromise ??= fetchAllPages(getCustomers)
      .then((items) => {
        this.allItems = items;
        return items;
      })
      .catch((error: unknown) => {
        this.allItemsPromise = null;
        throw error;
      });
    return this.allItemsPromise;
  }

  private async load(options: { resetPage?: boolean } = {}) {
    const seq = ++this.loadSeq;
    this.failed.set(false);
    this.searching.set(true);
    const page = options.resetPage ? 1 : this.page();
    if (options.resetPage) this.page.set(1);
    const q = this.query().trim().toLowerCase();
    try {
      if (q) {
        this.allItems ??= await this.prefetchAll();
        if (seq !== this.loadSeq) return;
        const filtered = this.allItems.filter(
          (c) => c.empresa.toLowerCase().includes(q) || c.ruc.toLowerCase().includes(q),
        );
        this.totalElements.set(filtered.length);
        this.totalPages.set(Math.max(1, Math.ceil(filtered.length / this.pageSize)));
        const clamped = Math.min(page, this.pageCount());
        if (clamped !== page) this.setPage(clamped);
        const start = (clamped - 1) * this.pageSize;
        this.customers.set(filtered.slice(start, start + this.pageSize));
      } else {
        const response = await getCustomers(page - 1, this.query().trim());
        if (seq !== this.loadSeq) return;
        this.totalPages.set(Math.max(1, response.totalPages || 1));
        this.totalElements.set(response.totalElements ?? response.content.length);
        const clamped = Math.min(page, this.pageCount());
        if (clamped !== page) {
          this.page.set(clamped);
          void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: listPageQuery(clamped),
            replaceUrl: true,
          });
          const retry = await getCustomers(clamped - 1, this.query().trim());
          if (seq !== this.loadSeq) return;
          this.customers.set(retry.content);
          this.totalPages.set(Math.max(1, retry.totalPages || 1));
          this.totalElements.set(retry.totalElements ?? retry.content.length);
        } else {
          this.customers.set(response.content);
        }
      }
    } catch {
      if (seq !== this.loadSeq) return;
      this.failed.set(true);
    } finally {
      if (seq === this.loadSeq) this.searching.set(false);
    }
  }
}
