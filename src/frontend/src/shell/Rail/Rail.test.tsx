import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useNavigate } from 'react-router-dom';
import { RAIL_KEY, THEME_KEY } from '../prefs';
import { Page, renderShell } from '../testing';
import DashboardLayout from '../DashboardLayout';
import type { MenuEntry } from '../menu';
import { usePageSections, type PageSection } from '../sections';

afterEach(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-rail');
  document.documentElement.setAttribute('data-theme', 'light');
});

describe('기능 목록', () => {
  test('무리 이름은 조직 이름 끝의 단위를 따른다', () => {
    renderShell();
    expect(screen.getByRole('button', { name: '본부 기능' })).toBeInTheDocument();
  });

  test('팀 대시보드면 「팀 기능」이다', () => {
    renderShell({ config: { org: '리스크관리팀', others: [] } });
    expect(screen.getByRole('button', { name: '팀 기능' })).toBeInTheDocument();
  });

  test('지금 주소의 기능 하나만 켠다', () => {
    renderShell({ path: '/kpi' });
    const on = screen.getByRole('link', { name: '실적 · KPI 관리' });
    expect(on).toHaveClass('is-on');
    expect(on).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: '전략과제 관리' })).not.toHaveClass('is-on');
    expect(document.querySelectorAll('.nav-item.is-on')).toHaveLength(1);
  });

  test('카테고리 안 기능은 카테고리 소제목 아래에 들여 그린다', () => {
    const { container } = renderShell();
    expect(container.querySelector('.nav-cat')).toHaveTextContent('계획 · 실적');
    expect(container.querySelectorAll('.nav-sub .nav-item')).toHaveLength(3);
    expect(container.querySelectorAll('.nav-group > .nav-item')).toHaveLength(1);
  });

  test('잠긴 기능은 링크가 아니고 잠긴 이유를 툴팁에 붙인다', () => {
    renderShell();
    const locked = screen.getByRole('button', { name: '경영계획 · 예산' });
    expect(locked).toHaveAttribute('aria-disabled', 'true');
    expect(locked.getAttribute('title')).toContain('접근 권한이 없습니다');
    expect(screen.queryByRole('link', { name: '경영계획 · 예산' })).toBeNull();
  });

  test('무리 이름을 누르면 무리가 접힌다', () => {
    const { container } = renderShell();
    const label = screen.getByRole('button', { name: '본부 기능' });
    fireEvent.click(label);
    expect(container.querySelector('.nav-group')).toHaveClass('is-closed');
    expect(label).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('주소', () => {
  test('메뉴에 없는 주소는 「없는 주소」 페이지를 보여 준다', () => {
    renderShell({ path: '/nope' });
    expect(screen.getByRole('heading', { name: '없는 주소' })).toBeInTheDocument();
  });

  test('메뉴에 / 가 없으면 첫 화면이 / 를 맡는다', () => {
    renderShell({ path: '/' });
    expect(screen.getByRole('heading', { name: '첫 화면' })).toBeInTheDocument();
  });

  test('메뉴에 / 가 있으면 그 기능이 / 를 맡는다', () => {
    renderShell({ path: '/', menu: [{ name: '경영 현황', path: '/', page: Page }] });
    expect(screen.getByRole('heading', { name: '페이지' })).toBeInTheDocument();
  });
});

describe('사이드바 접기', () => {
  test('여닫기 단추가 <html data-rail> 을 바꾸고 저장한다', () => {
    renderShell();
    fireEvent.click(screen.getByRole('button', { name: '사이드바 접기' }));
    expect(document.documentElement.getAttribute('data-rail')).toBe('collapsed');
    expect(localStorage.getItem(RAIL_KEY)).toBe('collapsed');

    fireEvent.click(screen.getByRole('button', { name: '사이드바 펼치기' }));
    expect(document.documentElement.hasAttribute('data-rail')).toBe(false);
    expect(localStorage.getItem(RAIL_KEY)).toBe('open');
  });
});

describe('본부 전환', () => {
  test('다른 대시보드가 없으면 드롭다운을 달지 않는다', () => {
    const { container } = renderShell();
    expect(container.querySelector('.org-pop')).toBeNull();
    expect(container.querySelector('.org-cv')).toBeNull();
  });

  test('다른 대시보드가 있으면 조직 이름을 눌러 목록을 열고 Esc 로 닫는다', () => {
    const { container } = renderShell({
      config: { org: '경영전략본부', others: [{ name: '주식운용본부', url: 'https://stock.example' }] },
    });
    fireEvent.click(screen.getByRole('button', { name: /경영전략본부/ }));
    const pop = container.querySelector('.org-pop');
    expect(pop).toHaveClass('is-open');
    expect(screen.getByRole('link', { name: '주식운용본부' })).toHaveAttribute('href', 'https://stock.example');
    expect(container.querySelector('.org-pop a.is-cur')).toHaveTextContent('경영전략본부');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(pop).not.toHaveClass('is-open');
  });
});

describe('하단 프로필', () => {
  // 조회 중에 「사용자」를 그리면 게이트웨이 뒤에서 「사용자」가 잠깐 보였다가 이름으로 바뀐다.
  test('조회 중에는 이름과 아바타 글자를 비워 둔다', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
    const { container } = renderShell();
    expect(container.querySelector('.rail-me .av')).toBeEmptyDOMElement();
    expect(container.querySelector('.rail-me .nm')).toBeEmptyDOMElement();
    expect(screen.queryByRole('button', { name: '로그아웃' })).toBeNull();
  });

  // 게이트웨이 밖(개발 서버 등)에서는 조회가 실패한다.
  test('계정을 모르면 「사용자」로 그리고 아이디 칸을 두지 않는다', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('끊김'); }));
    const { container } = renderShell();
    await waitFor(() => expect(container.querySelector('.rail-me .nm')).toHaveTextContent('사용자'));
    expect(container.querySelector('.rail-me .av')).toHaveTextContent('사');
    expect(container.querySelector('.rail-me .id')).toBeNull();
  });

  // 게이트웨이 뒤에서는 /auth/api/me 가 로그인한 사람을 돌려준다.
  test('로그인한 사람의 이름과 아이디를 그리고 로그아웃 단추를 둔다', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ userId: 7, name: '홍길동', emailId: 'hong.gd' })));
    const { container } = renderShell();

    expect(await screen.findByText('홍길동')).toBeInTheDocument();
    expect(container.querySelector('.rail-me .av')).toHaveTextContent('홍');
    expect(container.querySelector('.rail-me .id')).toHaveTextContent('hong.gd');
    expect(screen.getByRole('button', { name: '로그아웃' })).toBeInTheDocument();
  });

  test('로그인하지 않았으면 「사용자」로 그리고 로그아웃 단추를 두지 않는다', async () => {
    const fetchMock = vi.fn(async () => Response.json({ authenticated: false }));
    vi.stubGlobal('fetch', fetchMock);
    const { container } = renderShell();

    expect(fetchMock).toHaveBeenCalledWith('/auth/api/me', expect.anything());
    await waitFor(() => expect(container.querySelector('.rail-me .nm')).toHaveTextContent('사용자'));
    expect(screen.queryByRole('button', { name: '로그아웃' })).toBeNull();
  });

  test('프로필을 눌러 설정 판을 열고 밤을 고른다', () => {
    const { container } = renderShell();
    fireEvent.click(screen.getByRole('button', { name: '내 계정 · 설정' }));
    expect(container.querySelector('.rail-pop')).toHaveClass('is-open');

    fireEvent.click(screen.getByRole('button', { name: '밤' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    expect(screen.getByRole('button', { name: '밤' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('접힌 사이드바에서는 설정 판을 열지 않는다', () => {
    const { container } = renderShell();
    fireEvent.click(screen.getByRole('button', { name: '사이드바 접기' }));
    fireEvent.click(screen.getByRole('button', { name: '내 계정 · 설정' }));
    expect(container.querySelector('.rail-pop')).not.toHaveClass('is-open');
  });
});

describe('기능 이름 오른쪽 표시와 카테고리 이동', () => {
  const menu = [
    {
      cat: '계획 · 실적',
      items: [
        { name: '경영계획 · 예산', locked: true as const },
        { name: '실적 · KPI 관리', path: '/kpi', page: Page, marker: '3' },
        { name: '전략과제 관리', path: '/tasks', page: Page },
      ],
    },
    { cat: '잠긴 묶음', items: [{ name: '비공개 기능', locked: true as const }] },
  ];

  test('표시를 적은 기능에만 이름 오른쪽에 표시가 붙는다', () => {
    const { container } = renderShell({ menu });
    expect(container.querySelectorAll('.nav-item .mk')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /실적 · KPI 관리/ })).toHaveTextContent('3');
  });

  test('카테고리 이름은 그 안에서 처음 열리는 기능으로 가는 링크다', () => {
    renderShell({ menu });
    expect(screen.getByRole('link', { name: '계획 · 실적' })).toHaveAttribute('href', '/kpi');
  });

  test('열리는 기능이 없는 카테고리는 링크가 아니라 라벨이다', () => {
    renderShell({ menu });
    expect(screen.queryByRole('link', { name: '잠긴 묶음' })).toBeNull();
    expect(screen.getByText('잠긴 묶음')).toHaveClass('nav-cat');
  });
});

describe('하위 기능을 가진 기능', () => {
  const menu = [
    {
      cat: '현황',
      items: [
        { name: '펀드 현황', items: [{ name: '일간 현황', path: '/daily', page: Page }, { name: '월간 현황', path: '/monthly', page: Page }] },
        { name: '전부 잠김', items: [{ name: '비공개 A', locked: true as const }] },
      ],
    },
    { name: '리스크', items: [{ name: '한도', path: '/limit', page: Page }] },
  ];

  test('머리 줄은 처음 열리는 하위 기능으로 가고, 하위 기능은 그 아래에 그린다', () => {
    const { container } = renderShell({ menu });
    expect(screen.getByRole('link', { name: '펀드 현황' })).toHaveAttribute('href', '/daily');
    expect(container.querySelectorAll('.nav-parent .nav-children .nav-item')).toHaveLength(2 + 1 + 1);
    expect(screen.getByRole('link', { name: '월간 현황' })).toBeInTheDocument();
  });

  test('하위 기능이 모두 잠긴 기능의 머리 줄은 링크가 아니다', () => {
    renderShell({ menu });
    expect(screen.queryByRole('link', { name: '전부 잠김' })).toBeNull();
    expect(screen.getByText('전부 잠김').closest('.nav-item')).toHaveClass('is-locked');
  });

  test('지금 보는 화면이 하위 기능이면 머리 줄은 is-inside, 그 하위 기능만 켠다', () => {
    const { container } = renderShell({ path: '/monthly', menu });
    // 상태바 경로에도 같은 이름의 링크가 있으므로 사이드바 안에서만 찾는다
    expect(container.querySelector('.rail-nav a.is-parent')).toHaveClass('is-inside');
    expect(container.querySelector('.rail-nav a.is-on')).toHaveTextContent('월간 현황');
    expect(container.querySelectorAll('.nav-item.is-on')).toHaveLength(1);
  });

  test('카테고리 없이 낱개로 둔 기능도 하위 기능을 가질 수 있다', () => {
    renderShell({ menu });
    expect(screen.getByRole('link', { name: '리스크' })).toHaveAttribute('href', '/limit');
  });
});

describe('하위 사이드바', () => {
  const Winus = () => <DashboardLayout title="WINUS 데이터 조회" />;
  const Env = () => <DashboardLayout title="환경 변수" />;
  const Build = () => <DashboardLayout title="대시보드 만들기" />;
  const Ask = () => <DashboardLayout title="문의하기" />;
  const menu: MenuEntry[] = [
    { name: '문의하기', path: '/ask', page: Ask },
    {
      cat: '도구 설명서',
      items: [
        {
          name: '기본 인프라 · 전사 도구',
          sub: [
            { cat: '기본 인프라', items: [{ name: 'WINUS 데이터 조회', path: '/winus', page: Winus }, { name: '환경 변수', path: '/env', page: Env }] },
            { cat: '전사 도구', items: [{ name: '대시보드 만들기', path: '/build', page: Build }] },
          ],
        },
      ],
    },
  ];
  const nav = (c: HTMLElement) => c.querySelector('.rail-nav') as HTMLElement;
  const back = () => screen.getByRole('button', { name: '전체 메뉴' });

  test('전체 메뉴에서는 하위 사이드바 항목 한 줄만 그리고, 그 줄은 안의 첫 화면으로 가는 링크다', () => {
    const { container } = renderShell({ path: '/ask', menu });
    expect(within(nav(container)).getByRole('link', { name: '기본 인프라 · 전사 도구' })).toHaveAttribute('href', '/winus');
    expect(within(nav(container)).queryByText('WINUS 데이터 조회')).toBeNull();
    expect(screen.queryByRole('button', { name: '전체 메뉴' })).toBeNull();
  });

  test('하위 사이드바 항목을 누르면 첫 화면으로 가고 사이드바가 하위 목록으로 바뀐다', () => {
    const { container } = renderShell({ path: '/ask', menu });
    fireEvent.click(within(nav(container)).getByRole('link', { name: '기본 인프라 · 전사 도구' }));
    expect(screen.getByRole('heading', { name: 'WINUS 데이터 조회' })).toBeInTheDocument();
    expect(back()).toBeInTheDocument();
    expect(within(nav(container)).getByText('기본 인프라')).toBeInTheDocument();
    expect(within(nav(container)).getByRole('link', { name: '대시보드 만들기' })).toBeInTheDocument();
    expect(within(nav(container)).queryByRole('link', { name: '문의하기' })).toBeNull();
    expect(nav(container).querySelector('.nav-item.is-on')).toHaveTextContent('WINUS 데이터 조회');
  });

  test('하위 화면 주소로 바로 들어오면 처음부터 하위 사이드바를 그린다', () => {
    const { container } = renderShell({ path: '/env', menu });
    expect(back()).toBeInTheDocument();
    expect(nav(container).querySelector('.nav-item.is-on')).toHaveTextContent('환경 변수');
  });

  test('전체 메뉴를 누르면 본문은 그대로 두고, 하위 사이드바 항목을 켠 채로 전체 메뉴를 그린다', () => {
    const { container } = renderShell({ path: '/env', menu });
    fireEvent.click(back());
    expect(screen.getByRole('heading', { name: '환경 변수' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '전체 메뉴' })).toBeNull();
    expect(within(nav(container)).getByRole('link', { name: '문의하기' })).toBeInTheDocument();
    const on = nav(container).querySelectorAll('.nav-item.is-on');
    expect(on).toHaveLength(1);
    expect(on[0]).toHaveTextContent('기본 인프라 · 전사 도구');
  });

  test('전체 메뉴로 돌아간 뒤 같은 화면에서 하위 사이드바 항목을 다시 누르면 하위 목록을 그린다', () => {
    const { container } = renderShell({ path: '/winus', menu });
    fireEvent.click(back());
    fireEvent.click(within(nav(container)).getByRole('link', { name: '기본 인프라 · 전사 도구' }));
    expect(back()).toBeInTheDocument();
  });

  test('전체 메뉴로 돌아간 뒤 지금 화면으로 가는 상태바 경로를 누르면 하위 목록을 다시 그린다', () => {
    const { container } = renderShell({ path: '/winus', menu });
    fireEvent.click(back());
    fireEvent.click(container.querySelector('.topbar a.crumb') as HTMLElement);
    expect(back()).toBeInTheDocument();
  });

  test('전체 메뉴로 돌아간 뒤 페이지가 주소의 검색 조건만 바꾸면 사이드바를 그대로 둔다', () => {
    const Filter = () => {
      const navigate = useNavigate();
      return (
        <DashboardLayout title="필터 화면">
          <button type="button" onClick={() => navigate('?tab=2')}>
            탭 바꾸기
          </button>
        </DashboardLayout>
      );
    };
    const withFilter: MenuEntry[] = [menu[0], { name: '도구', sub: [{ name: '필터 화면', path: '/filter', page: Filter }] }];
    renderShell({ path: '/filter', menu: withFilter });
    fireEvent.click(back());
    fireEvent.click(screen.getByRole('button', { name: '탭 바꾸기' }));
    expect(screen.queryByRole('button', { name: '전체 메뉴' })).toBeNull();
  });

  test('Ctrl 을 누른 채 하위 사이드바 항목을 누르면 이 탭의 사이드바를 바꾸지 않는다', () => {
    const { container } = renderShell({ path: '/ask', menu });
    fireEvent.click(within(nav(container)).getByRole('link', { name: '기본 인프라 · 전사 도구' }), { ctrlKey: true });
    expect(screen.queryByRole('button', { name: '전체 메뉴' })).toBeNull();
  });

  test('안의 기능이 모두 잠긴 하위 사이드바는 링크가 아니고 잠긴 이유를 툴팁에 붙인다', () => {
    const { container } = renderShell({ path: '/ask', menu: [menu[0], { name: '잠긴 도구', sub: [{ name: '비공개', locked: true }] }] });
    expect(within(nav(container)).queryByRole('link', { name: '잠긴 도구' })).toBeNull();
    const row = within(nav(container)).getByText('잠긴 도구').closest('.nav-item');
    expect(row).toHaveClass('is-locked');
    expect(row).toHaveAttribute('title', expect.stringContaining('접근 권한이 없습니다'));
  });

  test('하위 사이드바 밖의 화면으로 옮기면 전체 메뉴를 그린다', () => {
    const { container } = renderShell({ path: '/env', menu });
    fireEvent.click(back());
    fireEvent.click(within(nav(container)).getByRole('link', { name: '문의하기' }));
    expect(screen.getByRole('heading', { name: '문의하기' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '전체 메뉴' })).toBeNull();
    expect(nav(container).querySelector('.nav-item.is-on')).toHaveTextContent('문의하기');
  });
});

describe('페이지 절 목록', () => {
  const SECTIONS: PageSection[] = [
    { id: 'setup', label: '설치' },
    { id: 'update', label: '업데이트' },
    { id: 'faq', label: '문제 해결', note: '참고', divider: true },
  ];
  const ONE: PageSection[] = [{ id: 'only', label: '하나뿐인 절' }];

  function GuidePage() {
    usePageSections(SECTIONS);
    return (
      <DashboardLayout title="설치">
        {SECTIONS.map((s) => (
          <section id={s.id} key={s.id}>
            {s.label}
          </section>
        ))}
      </DashboardLayout>
    );
  }
  /* 절 안의 단계(step)로 이동하는 본문 링크가 있는 페이지 */
  function StepPage() {
    const { go } = usePageSections(SECTIONS);
    return (
      <DashboardLayout title="단계">
        <section id="setup">설치</section>
        <section id="update">
          업데이트
          <div id="update-step">단계</div>
        </section>
        <section id="faq">문제 해결</section>
        <button type="button" onClick={() => go('update-step')}>
          단계로
        </button>
      </DashboardLayout>
    );
  }
  function OnePage() {
    usePageSections(ONE);
    return <DashboardLayout title="하나" />;
  }
  const menu: MenuEntry[] = [
    {
      cat: '가이드',
      items: [
        { name: '설치 가이드', path: '/guide', page: GuidePage },
        { name: '절 하나', path: '/one', page: OnePage },
        { name: '단계 이동', path: '/step', page: StepPage },
        { name: '일반 기능', path: '/plain', page: Page },
      ],
    },
  ];

  test('켜진 기능 바로 아래에 페이지가 알린 절을 그린다', () => {
    const { container } = renderShell({ path: '/guide', menu });
    const on = screen.getByRole('link', { name: '설치 가이드' });
    const toc = on.nextElementSibling;
    expect(toc).toHaveClass('nav-toc');
    expect(container.querySelectorAll('.nav-toc')).toHaveLength(1);
    const items = [...container.querySelectorAll('.nav-toc-item')].map((b) => b.textContent);
    expect(items).toEqual(['설치', '업데이트', '문제 해결 (참고)']);
  });

  test('구분선은 divider 가 있는 절 바로 위에 하나만 둔다', () => {
    const { container } = renderShell({ path: '/guide', menu });
    const seps = container.querySelectorAll('.nav-toc-sep');
    expect(seps).toHaveLength(1);
    expect(seps[0].nextElementSibling).toHaveTextContent('문제 해결');
  });

  test('처음에는 첫 절을 지금 읽는 절로 표시한다', () => {
    /* jsdom 은 모든 요소의 위치를 0 으로 돌려주므로 절 위치를 실제 화면처럼 정해 준다 */
    const TOPS: Record<string, number> = { setup: 100, update: 700, faq: 1300 };
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return { top: TOPS[this.id] ?? 0 } as DOMRect;
    });
    renderShell({ path: '/guide', menu });
    rect.mockRestore();
    expect(screen.getByRole('button', { name: '설치' })).toHaveAttribute('aria-current', 'location');
    expect(screen.getByRole('button', { name: '업데이트' })).not.toHaveAttribute('aria-current');
  });

  test('절을 누르면 그 절로 스크롤하고 그 절을 표시한다', () => {
    const scrollBy = vi.fn();
    vi.stubGlobal('scrollBy', scrollBy);
    renderShell({ path: '/guide', menu });
    fireEvent.click(screen.getByRole('button', { name: '업데이트' }));
    expect(scrollBy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: '업데이트' })).toHaveClass('is-on');
    expect(screen.getByRole('button', { name: '설치' })).not.toHaveClass('is-on');
  });

  test('스크롤해서 읽는 선을 넘은 마지막 절을 표시한다', async () => {
    const tops: Record<string, number> = { setup: 100, update: 700, faq: 1300 };
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return { top: tops[this.id] ?? 0 } as DOMRect;
    });
    renderShell({ path: '/guide', menu });
    tops.setup = -600;
    tops.update = 60;
    tops.faq = 600;
    fireEvent.scroll(document);
    await waitFor(() => expect(screen.getByRole('button', { name: '업데이트' })).toHaveAttribute('aria-current', 'location'));
    expect(screen.getByRole('button', { name: '설치' })).not.toHaveAttribute('aria-current');
    rect.mockRestore();
  });

  test('절을 누른 직후라도 사용자가 직접 스크롤하면 그 위치의 절을 표시한다', async () => {
    vi.stubGlobal('scrollBy', vi.fn());
    const tops: Record<string, number> = { setup: -600, update: 60, faq: 600 };
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return { top: tops[this.id] ?? 0 } as DOMRect;
    });
    renderShell({ path: '/guide', menu });
    fireEvent.click(screen.getByRole('button', { name: '업데이트' }));
    /* 부드러운 스크롤이 끝나기 전에 사용자가 휠로 맨 위까지 올라간다 */
    tops.setup = 100;
    tops.update = 700;
    tops.faq = 1300;
    fireEvent.wheel(document);
    fireEvent.scroll(document);
    await waitFor(() => expect(screen.getByRole('button', { name: '설치' })).toHaveAttribute('aria-current', 'location'));
    rect.mockRestore();
  });

  test('페이지 끝에서 누른 절은 사용자가 스크롤할 때까지 표시한다', async () => {
    vi.stubGlobal('scrollBy', vi.fn());
    const tops: Record<string, number> = { setup: -1200, update: -300, faq: 400 };
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return { top: tops[this.id] ?? 0 } as DOMRect;
    });
    /* 페이지 맨 아래까지 내려온 상태. 마지막 절이 짧아 읽는 선까지 올라오지 못한다 */
    const root = document.documentElement;
    Object.defineProperty(root, 'scrollHeight', { configurable: true, value: 2000 });
    Object.defineProperty(root, 'clientHeight', { configurable: true, value: 800 });
    vi.stubGlobal('innerHeight', 800);
    vi.stubGlobal('scrollY', 1200);
    renderShell({ path: '/guide', menu });
    fireEvent.click(screen.getByRole('button', { name: '업데이트' }));
    /* 부드러운 스크롤이 끝나고 한참 지난 뒤 스크롤 이벤트가 와도 누른 절이 남는다 */
    const later = Date.now() + 5000;
    const now = vi.spyOn(Date, 'now').mockReturnValue(later);
    fireEvent.scroll(document);
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    expect(screen.getByRole('button', { name: '업데이트' })).toHaveAttribute('aria-current', 'location');
    /* 사이드바 위의 휠은 본문을 스크롤하지 않으므로 누른 절이 남는다 */
    fireEvent.wheel(screen.getByRole('button', { name: '업데이트' }));
    fireEvent.scroll(document);
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    expect(screen.getByRole('button', { name: '업데이트' })).toHaveAttribute('aria-current', 'location');
    /* 사용자가 직접 스크롤하면 다시 위치로 계산한다 */
    fireEvent.wheel(document);
    fireEvent.scroll(document);
    await waitFor(() => expect(screen.getByRole('button', { name: '문제 해결 (참고)' })).toHaveAttribute('aria-current', 'location'));
    now.mockRestore();
    rect.mockRestore();
    delete (root as unknown as Record<string, unknown>).scrollHeight;
    delete (root as unknown as Record<string, unknown>).clientHeight;
  });

  test('절이 있는 다른 페이지로 옮기면 그 페이지의 절로 바뀐다', async () => {
    const OTHER: PageSection[] = [
      { id: 'x1', label: '첫째' },
      { id: 'x2', label: '둘째' },
    ];
    function OtherPage() {
      usePageSections(OTHER);
      return <DashboardLayout title="다른 가이드" />;
    }
    const two: MenuEntry[] = [
      { cat: '가이드', items: [...(menu[0] as { items: MenuEntry[] }).items, { name: '다른 가이드', path: '/other', page: OtherPage }] } as MenuEntry,
    ];
    const { container } = renderShell({ path: '/guide', menu: two });
    fireEvent.click(screen.getByRole('link', { name: '다른 가이드' }));
    await waitFor(() => expect([...container.querySelectorAll('.nav-toc-item')].map((b) => b.textContent)).toEqual(['첫째', '둘째']));
    expect(container.querySelectorAll('.nav-toc')).toHaveLength(1);
    expect(screen.getByRole('link', { name: '다른 가이드' }).nextElementSibling).toHaveClass('nav-toc');
  });

  test('페이지가 그릴 때마다 새 배열을 넘겨도 끝없이 다시 그리지 않는다', () => {
    let renders = 0;
    function InlinePage() {
      renders += 1;
      usePageSections([
        { id: 'i1', label: '하나' },
        { id: 'i2', label: '둘' },
      ]);
      return <DashboardLayout title="인라인" />;
    }
    renderShell({ path: '/inline', menu: [{ name: '인라인', path: '/inline', page: InlinePage }] });
    expect(renders).toBeLessThan(10);
    expect(screen.getByRole('button', { name: '둘' })).toBeInTheDocument();
  });

  test('상위 기능 안의 하위 기능에도 목록을 붙인다', () => {
    const nested: MenuEntry[] = [{ name: '설명서', items: [{ name: '설치 가이드', path: '/guide', page: GuidePage }] }];
    const { container } = renderShell({ path: '/guide', menu: nested });
    expect(container.querySelector('.nav-children .nav-toc')).not.toBeNull();
  });

  test('절 안의 단계로 이동하면 그 단계가 든 절을 표시한다', () => {
    vi.stubGlobal('scrollBy', vi.fn());
    renderShell({ path: '/step', menu });
    fireEvent.click(screen.getByRole('button', { name: '단계로' }));
    expect(screen.getByRole('button', { name: '업데이트' })).toHaveAttribute('aria-current', 'location');
  });

  test('절이 하나뿐인 페이지는 목록을 그리지 않는다', () => {
    const { container } = renderShell({ path: '/one', menu });
    expect(container.querySelector('.nav-toc')).toBeNull();
  });

  test('절을 알리지 않는 페이지로 옮기면 목록이 사라진다', async () => {
    const { container } = renderShell({ path: '/guide', menu });
    expect(container.querySelector('.nav-toc')).not.toBeNull();
    fireEvent.click(screen.getByRole('link', { name: '일반 기능' }));
    await waitFor(() => expect(container.querySelector('.nav-toc')).toBeNull());
  });
});
