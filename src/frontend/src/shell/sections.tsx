/* 페이지 절 목록. 셸 파일이다. 고치지 않는다.

   긴 설명 페이지가 자기 절(섹션) 목록을 셸에 알리면, 사이드바가 지금 보는 기능 바로 아래에 그 목록을
   한 칸 더 들여 그린다. 페이지는 usePageSections 하나만 부른다.

     const SECTIONS = [{ id: 'setup', label: '설치' }, { id: 'update', label: '업데이트' }];
     function Guide() {
       const { active, go } = usePageSections(SECTIONS);
       return <DashboardLayout title="설치">
         <section id="setup">…</section>
         <section id="update">…</section>
       </DashboardLayout>;
     }

   id 는 본문 요소의 id 다. 절이 두 개 이상일 때만 사이드바에 그린다. 하나뿐이면 목록이 제목을 되풀이할 뿐이다.
   돌려받은 active(지금 읽는 절)와 go(그 절로 이동)는 페이지 안 목차를 그릴 때 함께 쓴다.
   사이드바와 페이지 안 목차가 같은 값을 읽어야 두 곳의 굵은 항목이 어긋나지 않는다. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export type PageSection = {
  /** 본문 요소의 id */
  id: string;
  /** 사이드바와 목차에 보일 이름 */
  label: string;
  /** 이름 뒤에 흐린 글자로 붙이는 꼬리표(예: 선택, 참고). 괄호는 셸이 붙인다 */
  note?: string;
  /** 이 절 위에 구분선을 둔다. 본문과 성격이 다른 참고 절을 나눌 때 쓴다 */
  divider?: boolean;
};

type Sections = {
  sections: PageSection[];
  active: string | null;
  go: (id: string) => void;
  register: (sections: PageSection[]) => () => void;
};

const SectionsContext = createContext<Sections | null>(null);

/* 이 높이(상태바 아래 여유 포함)보다 위로 올라간 절 중 마지막 절을 지금 읽는 절로 본다 */
const READ_LINE = 140;
/* 스크롤 단추. 이 단추를 누르면 사용자가 직접 스크롤하는 것으로 본다 */
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

/* 본문을 실제로 스크롤하는 요소. 셸은 창 전체를 스크롤하지만 기능 화면이 안쪽 스크롤 칸을 둘 수도 있다 */
function scrollerOf(el: HTMLElement): HTMLElement | null {
  for (let n = el.parentElement; n; n = n.parentElement) {
    const o = getComputedStyle(n).overflowY;
    if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight) return n;
  }
  return null;
}

function topbarHeight(): number {
  return document.querySelector('.topbar')?.getBoundingClientRect().height ?? 0;
}

export function SectionsProvider({ children }: { children: ReactNode }) {
  const [sections, setSections] = useState<PageSection[]>([]);
  const [active, setActive] = useState<string | null>(null);
  /* 절을 눌러 이동하면 사용자가 직접 스크롤할 때까지 누른 절을 그대로 표시한다.
     시간으로 풀면 두 가지가 틀린다. 그 시간 안에 사용자가 스크롤해 멈추면 누른 절이 계속 굵게 남고,
     페이지 끝의 짧은 절은 시간이 지나면 「맨 아래면 마지막 절」 규칙에 밀려 누른 절 대신 굵어진다 */
  const pinned = useRef(false);
  /* go 가 이동할 요소가 든 절을 찾을 때 읽는다. go 를 다시 만들지 않으려고 상태 대신 ref 로도 둔다 */
  const current = useRef<PageSection[]>([]);

  const register = useCallback((next: PageSection[]) => {
    current.current = next;
    pinned.current = false;
    setSections(next);
    setActive(next[0]?.id ?? null);
    return () => {
      setSections((cur) => (cur === next ? [] : cur));
    };
  }, []);

  useEffect(() => {
    if (sections.length === 0) return;
    let frame = 0;
    const spy = () => {
      if (pinned.current) return;
      let cur = sections[0].id;
      for (const s of sections) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top < READ_LINE) cur = s.id;
      }
      /* 맨 아래까지 내렸으면 마지막 절이다. 마지막 절이 짧으면 읽는 선까지 올라오지 못한다 */
      const root = document.scrollingElement ?? document.documentElement;
      if (root.scrollHeight > root.clientHeight && window.scrollY + window.innerHeight >= root.scrollHeight - 2) {
        cur = sections[sections.length - 1].id;
      }
      setActive(cur);
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(spy);
    };
    /* 휠·터치·스크롤 단추·스크롤바 누름은 사용자가 직접 스크롤하는 입력이다. 누른 절 고정을 풀고 위치로 다시 계산한다.
       본문 글자를 누르는 것은 스크롤이 아니므로 스크롤바가 있는 요소(창 전체는 html)를 누를 때만 푼다 */
    const release = (e: Event) => {
      if (!pinned.current) return;
      /* 사이드바 안의 휠과 단추는 본문을 스크롤하지 않는다 */
      if (e.target instanceof Element && e.target.closest('.rail')) return;
      if (e instanceof KeyboardEvent && !SCROLL_KEYS.has(e.key)) return;
      if (e.type === 'mousedown') {
        const t = e.target;
        if (!(t instanceof HTMLElement)) return;
        const o = getComputedStyle(t).overflowY;
        if (t !== document.documentElement && o !== 'auto' && o !== 'scroll') return;
      }
      pinned.current = false;
      onScroll();
    };
    const INPUTS = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const;
    spy();
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    for (const n of INPUTS) document.addEventListener(n, release, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('scroll', onScroll, { capture: true });
      for (const n of INPUTS) document.removeEventListener(n, release, { capture: true });
    };
  }, [sections]);

  const go = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const sc = scrollerOf(el);
    /* 상태바가 위에 붙어 있으므로 그 높이와 16px 여유만큼 덜 올린다 */
    const top = el.getBoundingClientRect().top - (sc ? sc.getBoundingClientRect().top : topbarHeight()) - 16;
    /* 동작 줄이기 설정이면 바로 옮긴다. JS 의 smooth 는 CSS 의 scroll-behavior 설정보다 앞선다 */
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = reduce ? 'auto' : 'smooth';
    if (sc) sc.scrollBy({ top, behavior });
    else window.scrollBy({ top, behavior });
    /* 키보드로 누른 사람이 이어서 본문을 읽게 포커스를 그 절로 옮긴다 */
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
    pinned.current = true;
    /* 절 안의 단계처럼 절 목록에 없는 요소로 이동하면, 그 요소가 든 절(앞에서 가장 가까운 절)을 표시한다.
       목록에 없는 id 를 그대로 두면 사이드바와 목차 어디에도 굵은 항목이 남지 않는다 */
    let owner: string | null = null;
    for (const s of current.current) {
      const node = document.getElementById(s.id);
      if (node && (node === el || node.contains(el) || node.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)) owner = s.id;
    }
    setActive(owner ?? id);
  }, []);

  const value = useMemo(() => ({ sections, active, go, register }), [sections, active, go, register]);
  return <SectionsContext.Provider value={value}>{children}</SectionsContext.Provider>;
}

function useSections(): Sections {
  const ctx = useContext(SectionsContext);
  if (!ctx) throw new Error('[shell] ShellProvider 밖에서 usePageSections 를 썼다.');
  return ctx;
}

/** 페이지가 자기 절 목록을 셸에 알린다. 페이지를 떠나면 셸이 목록을 지운다.
    목록은 내용으로 비교한다. 페이지가 그릴 때마다 배열을 새로 만들어 넘겨도 다시 알리지 않는다 */
export function usePageSections(sections: PageSection[]): { active: string | null; go: (id: string) => void } {
  const { register, active, go } = useSections();
  const key = JSON.stringify(sections);
  /* 내용(key)이 같으면 같은 목록이다. 배열이 새로 만들어졌다고 다시 알리면 셸과 페이지가 끝없이 다시 그려진다 */
  const stable = useMemo(() => sections, [key]);
  useEffect(() => register(stable), [register, stable]);
  return { active, go };
}

/** 사이드바가 읽는다. 페이지는 usePageSections 를 쓴다 */
export function useRailSections(): Pick<Sections, 'sections' | 'active' | 'go'> {
  const { sections, active, go } = useSections();
  return { sections, active, go };
}
