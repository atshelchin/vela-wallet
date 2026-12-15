/**
 * The app's notice toast (owner decision 2026-10-28: a node of the person's
 * that stopped answering is said once a session, with the way to its RPC):
 * said from a live region that was already there, put away by its ✕ or its
 * action, gone on its own after a while, and centred on the page's column
 * when the page names one.
 */
import { tick } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '#lib/tokens/tokens.css';
import { noticeToast, toastAnchor } from './notice-toast.svelte';
import NoticeToastHost from './NoticeToastHost.svelte';

const NOTICE = {
	tone: 'warning' as const,
	title: 'Your Base node isn’t answering — public nodes serve it for now.',
	closeLabel: 'Close',
	topic: 'node:8453'
};

afterEach(() => {
	noticeToast.dismiss();
	vi.useRealTimers();
});

describe('the toast', () => {
	it('says the notice from a region that was already there, and ✕ puts it away', async () => {
		const screen = render(NoticeToastHost);
		noticeToast.notify(NOTICE);
		await tick();
		const toast = screen.container.querySelector('.toast') as HTMLElement;
		expect(toast.textContent).toContain(NOTICE.title);
		expect(screen.container.querySelector('[aria-live="polite"]')?.contains(toast)).toBe(true);
		(toast.querySelector('button.close') as HTMLButtonElement).click();
		await tick();
		expect(screen.container.querySelector('.toast')).toBeNull();
	});

	it('its action opens the place in the app, and puts it away', async () => {
		const onpress = vi.fn();
		const screen = render(NoticeToastHost);
		noticeToast.notify({ ...NOTICE, action: { label: 'Open its RPC', onpress } });
		await tick();
		const action = [...screen.container.querySelectorAll<HTMLButtonElement>('.toast button')].find(
			(button) => button.textContent?.trim() === 'Open its RPC'
		);
		action!.click();
		await tick();
		expect(onpress).toHaveBeenCalledTimes(1);
		expect(noticeToast.current).toBeNull();
	});

	it('leaves on its own after a while', async () => {
		vi.useFakeTimers();
		render(NoticeToastHost);
		noticeToast.notify(NOTICE);
		await tick();
		expect(noticeToast.current).not.toBeNull();
		await vi.advanceTimersByTimeAsync(9000);
		expect(noticeToast.current).toBeNull();
	});

	it('is taken back by its topic, and only by its own', () => {
		noticeToast.notify(NOTICE);
		noticeToast.withdraw('node:1');
		expect(noticeToast.current?.title).toBe(NOTICE.title);
		noticeToast.withdraw(NOTICE.topic);
		expect(noticeToast.current).toBeNull();
	});
});

describe('where the toast sits', () => {
	it('centres on the page’s own column, and that column makes room for it at its end', async () => {
		const column = document.createElement('div');
		column.style.cssText = 'position: fixed; left: 300px; top: 0; width: 800px; height: 600px';
		document.body.appendChild(column);
		const release = toastAnchor(column);
		try {
			const screen = render(NoticeToastHost);
			noticeToast.notify(NOTICE);
			await tick();
			const region = screen.container.querySelector('.region') as HTMLElement;
			await vi.waitFor(() => {
				expect(region.getBoundingClientRect().left).toBeCloseTo(300, 0);
				expect(region.getBoundingClientRect().width).toBeCloseTo(800, 0);
			});
			const toast = region.querySelector('.toast') as HTMLElement;
			const middle = toast.getBoundingClientRect().left + toast.getBoundingClientRect().width / 2;
			expect(middle).toBeCloseTo(300 + 400, 0);
			// Room at the column's end, the toast's height and a gap.
			await vi.waitFor(() => expect(column.style.getPropertyValue('--toast-room')).toContain('px'));
			noticeToast.dismiss();
			await tick();
			await vi.waitFor(() => expect(column.style.getPropertyValue('--toast-room')).toBe(''));
		} finally {
			release();
			column.remove();
		}
		expect(noticeToast.anchor).toBeNull();
	});

	it('with no column named, centres on the window', async () => {
		const screen = render(NoticeToastHost);
		noticeToast.notify(NOTICE);
		await tick();
		const region = screen.container.querySelector('.region') as HTMLElement;
		expect(region.classList.contains('anchored')).toBe(false);
		expect(Math.round(region.getBoundingClientRect().left)).toBe(0);
	});
});
