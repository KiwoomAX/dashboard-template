import { buildMenu, collectFeatureMenus, type FeatureMenu } from './feature-menu';
import { checkMenu, type MenuEntry } from './shell/menu';

const P = () => null;
const feature = (name: string, extra: Partial<FeatureMenu> = {}): FeatureMenu => ({ name, page: P, ...extra });

describe('collectFeatureMenus — import.meta.glob 결과에서 폴더 이름별로 모은다', () => {
  test('경로에서 폴더 이름을 뽑는다 — 하이픈이 든 기능 이름도 그대로다', () => {
    const modules = {
      './features/email-summary/menu.ts': { default: feature('메일 요약') },
      './features/fund_list/menu.ts': { default: feature('펀드 목록') },
    };

    expect(Object.keys(collectFeatureMenus(modules)).sort()).toEqual(['email-summary', 'fund_list']);
    expect(collectFeatureMenus(modules)['email-summary'].name).toBe('메일 요약');
  });

  test('menu.ts 가 아닌 경로는 건너뛴다 — glob 이 모으는 menu.ts 와 범위가 같다', () => {
    const modules = {
      './features/x/other.ts': { default: feature('x') },
      './features/y/menu.tsx': { default: feature('y') },
      './features/z/menu.js': { default: feature('z') },
    };

    expect(collectFeatureMenus(modules)).toEqual({});
  });
});

describe('buildMenu — 기능 폴더의 menu.ts 로 메뉴 목록을 만든다', () => {
  test('기능이 없으면 빈 목록이다', () => {
    expect(buildMenu({})).toEqual([]);
  });

  test('주소를 안 적으면 /<폴더 이름> 이고, 적으면 그 값이다', () => {
    const menu = buildMenu({
      'email-summary': feature('메일 요약'),
      'fund-list': feature('펀드 목록', { path: '/' }),
    });

    // 폴더 이름순이면 email-summary 가 앞이지만, 첫 화면(path: '/') 기능이 맨 앞에 온다
    expect(menu).toEqual([
      { name: '펀드 목록', path: '/', page: P },
      { name: '메일 요약', path: '/email-summary', page: P },
    ]);
  });

  test('같은 조건의 기능은 폴더 이름순으로 놓는다', () => {
    const menu = buildMenu({
      b: feature('B'),
      c: feature('C'),
      a: feature('A'),
    });

    expect(menu.map((entry) => ('name' in entry ? entry.name : entry.cat))).toEqual(['A', 'B', 'C']);
  });

  test('같은 cat 은 한 카테고리로 합치고, 낱개 기능은 카테고리 앞에 모은다', () => {
    const menu = buildMenu({
      kpi: feature('실적', { cat: '계획 · 실적' }),
      home: feature('경영 현황'),
      plan: feature('계획', { cat: '계획 · 실적' }),
      audit: feature('감사', { cat: '지배구조' }),
    });

    // 폴더 이름순(audit, home, kpi, plan)으로 처음 나온 카테고리부터 놓는다
    expect(menu).toEqual([
      { name: '경영 현황', path: '/home', page: P },
      { cat: '지배구조', items: [{ name: '감사', path: '/audit', page: P }] },
      {
        cat: '계획 · 실적',
        items: [
          { name: '실적', path: '/kpi', page: P },
          { name: '계획', path: '/plan', page: P },
        ],
      },
    ]);
  });

  test("첫 화면(path: '/') 기능은 낱개 기능 중 맨 앞에 온다 — 폴더 이름과 상관없다", () => {
    const menu = buildMenu({
      'alerts-log': feature('알림 이력'),
      overview: feature('개요', { path: '/' }),
      budget: feature('예산'),
    });

    expect(menu.map((entry) => ('cat' in entry ? entry.cat : entry.name))).toEqual(['개요', '알림 이력', '예산']);
  });

  test('카테고리는 처음 나온 순서로 놓는다 — 폴더 이름순으로 센다', () => {
    const menu = buildMenu({
      b: feature('나', { cat: '둘째' }),
      a: feature('가', { cat: '첫째' }),
    });

    expect(menu.map((entry) => ('cat' in entry ? entry.cat : entry.name))).toEqual(['첫째', '둘째']);
  });

  test('손으로 적은 항목은 적은 순서를 그대로 지킨다 — 카테고리 뒤에 적은 낱개 항목도 뒤에 남는다', () => {
    const manual: MenuEntry[] = [
      { name: '예산', locked: true },
      { cat: '계획 · 실적', items: [{ name: '월간 실적', path: '/monthly', page: P }] },
      { name: '리스크', locked: true },
    ];
    const menu = buildMenu({ home: feature('경영 현황'), audit: feature('감사', { cat: '지배구조' }) }, manual);

    expect(menu).toEqual([
      { name: '예산', locked: true },
      { name: '경영 현황', path: '/home', page: P },
      { cat: '계획 · 실적', items: [{ name: '월간 실적', path: '/monthly', page: P }] },
      { name: '리스크', locked: true },
      { cat: '지배구조', items: [{ name: '감사', path: '/audit', page: P }] },
    ]);
  });

  test('손으로 적은 항목은 기능보다 앞에 오고, 같은 이름의 카테고리는 기능과 합쳐진다', () => {
    const manual: MenuEntry[] = [
      { name: '예산', locked: true },
      { cat: '계획 · 실적', items: [{ name: '월간 실적', path: '/monthly', page: P }] },
    ];
    const menu = buildMenu({ kpi: feature('실적', { cat: '계획 · 실적' }) }, manual);

    expect(menu).toEqual([
      { name: '예산', locked: true },
      {
        cat: '계획 · 실적',
        items: [
          { name: '월간 실적', path: '/monthly', page: P },
          { name: '실적', path: '/kpi', page: P },
        ],
      },
    ]);
  });

  test('만든 목록은 셸의 규칙 검사(낱개 기능은 카테고리 사이에 끼우지 않는다)를 통과한다', () => {
    const menu = buildMenu(
      {
        a: feature('가', { cat: '첫째' }),
        b: feature('나'),
        c: feature('다', { cat: '둘째' }),
        d: feature('라'),
      },
      [{ name: '예산', locked: true }],
    );

    expect(checkMenu(menu)).toEqual([]);
  });
});

describe('buildMenu — 사이드바 오른쪽 표시', () => {
  test('marker 를 적은 기능만 메뉴 줄에 marker 가 들어간다', () => {
    const menu = buildMenu({ a: feature('A', { marker: '3' }), b: feature('B') });
    expect(menu).toEqual([
      { name: 'A', path: '/a', page: P, marker: '3' },
      { name: 'B', path: '/b', page: P },
    ]);
  });
});

describe('buildMenu — 하위 기능을 가진 기능', () => {
  test('같은 카테고리 안에서 parent 가 같은 기능은 한 기능 아래 하위 기능으로 묶인다', () => {
    const menu = buildMenu({
      daily: feature('일간 현황', { cat: '현황', parent: '펀드 현황' }),
      monthly: feature('월간 현황', { cat: '현황', parent: '펀드 현황' }),
      solo: feature('단독', { cat: '현황' }),
    });
    expect(menu).toEqual([
      {
        cat: '현황',
        items: [
          { name: '펀드 현황', items: [{ name: '일간 현황', path: '/daily', page: P }, { name: '월간 현황', path: '/monthly', page: P }] },
          { name: '단독', path: '/solo', page: P },
        ],
      },
    ]);
  });

  test('카테고리가 없는 기능도 parent 로 묶이고, 첫 화면 기능은 parent 를 적어도 낱개로 맨 앞에 온다', () => {
    const menu = buildMenu({
      a: feature('A', { parent: '묶음' }),
      b: feature('B', { parent: '묶음' }),
      home: feature('홈', { path: '/', parent: '묶음' }),
    });
    expect(menu).toEqual([
      { name: '홈', path: '/', page: P },
      { name: '묶음', items: [{ name: 'A', path: '/a', page: P }, { name: 'B', path: '/b', page: P }] },
    ]);
  });

  test('다른 카테고리의 같은 parent 이름은 서로 섞이지 않는다', () => {
    const menu = buildMenu({
      a: feature('A', { cat: '하나', parent: '묶음' }),
      b: feature('B', { cat: '둘', parent: '묶음' }),
    });
    expect(menu).toHaveLength(2);
  });
});

describe('buildMenu — 직접 적은 목록과 합칠 때 같은 이름의 하위 기능 묶음', () => {
  test('직접 적은 카테고리의 묶음과 기능 폴더의 parent 가 같은 이름이면 하나로 합친다', () => {
    const manual: MenuEntry[] = [
      { cat: '현황', items: [{ name: '펀드 현황', items: [{ name: '직접 적은 화면', path: '/manual', page: P }] }] },
    ];
    const menu = buildMenu({ daily: feature('일간 현황', { cat: '현황', parent: '펀드 현황' }) }, manual);
    expect(menu).toEqual([
      {
        cat: '현황',
        items: [{ name: '펀드 현황', items: [{ name: '직접 적은 화면', path: '/manual', page: P }, { name: '일간 현황', path: '/daily', page: P }] }],
      },
    ]);
  });

  test('직접 적은 목록의 객체는 고치지 않는다', () => {
    const parent = { name: '펀드 현황', items: [{ name: '직접 적은 화면', path: '/manual', page: P }] };
    const manual: MenuEntry[] = [{ cat: '현황', items: [parent] }];
    buildMenu({ daily: feature('일간 현황', { cat: '현황', parent: '펀드 현황' }) }, manual);
    expect(parent.items).toHaveLength(1);
  });

  test('카테고리 없는 묶음도 직접 적은 낱개 묶음과 같은 이름이면 합친다', () => {
    const manual: MenuEntry[] = [{ name: '리스크', items: [{ name: '직접 적은 화면', path: '/manual', page: P }] }];
    const menu = buildMenu({ limit: feature('한도', { parent: '리스크' }) }, manual);
    expect(menu).toHaveLength(1);
    expect(menu[0]).toMatchObject({ name: '리스크' });
    expect((menu[0] as { items: unknown[] }).items).toHaveLength(2);
  });
});

describe('buildMenu — 하위 사이드바', () => {
  const TOOLS = '기본 인프라 · 전사 도구';

  test('sub 가 같은 기능은 한 하위 사이드바로 모이고, 그 안에서 cat 과 parent 를 센다', () => {
    const menu = buildMenu({
      winus: feature('WINUS 데이터 조회', { sub: TOOLS, cat: '기본 인프라' }),
      build: feature('대시보드 만들기', { sub: TOOLS, cat: '전사 도구' }),
      env: feature('환경 변수', { sub: TOOLS, cat: '기본 인프라', parent: '설정' }),
      ask: feature('문의하기'),
    });
    expect(menu).toEqual([
      { name: '문의하기', path: '/ask', page: P },
      {
        name: TOOLS,
        sub: [
          { cat: '전사 도구', items: [{ name: '대시보드 만들기', path: '/build', page: P }] },
          {
            cat: '기본 인프라',
            items: [{ name: '설정', items: [{ name: '환경 변수', path: '/env', page: P }] }, { name: 'WINUS 데이터 조회', path: '/winus', page: P }],
          },
        ],
      },
    ]);
    expect(checkMenu(menu)).toEqual([]);
  });

  test('직접 적은 목록에 같은 이름의 하위 사이드바가 있으면 그 자리에 합치고, 직접 적은 객체는 고치지 않는다', () => {
    const tools = { name: TOOLS, sub: [{ name: '직접 적은 화면', path: '/manual', page: P }] };
    const manual: MenuEntry[] = [{ cat: '도구 설명서', items: [tools] }];
    const menu = buildMenu({ winus: feature('WINUS 데이터 조회', { sub: TOOLS }), ask: feature('문의하기') }, manual);
    expect(menu).toEqual([
      { name: '문의하기', path: '/ask', page: P },
      {
        cat: '도구 설명서',
        items: [{ name: TOOLS, sub: [{ name: '직접 적은 화면', path: '/manual', page: P }, { name: 'WINUS 데이터 조회', path: '/winus', page: P }] }],
      },
    ]);
    expect(tools.sub).toHaveLength(1);
  });

  test("첫 화면 기능에 sub 와 함께 cat · parent 를 적어도 전체 메뉴의 카테고리에 넣지 않고 낱개로 맨 앞에 둔다", () => {
    const menu = buildMenu({ home: feature('홈', { path: '/', sub: TOOLS, cat: '기본 인프라', parent: '묶음' }), winus: feature('WINUS', { sub: TOOLS }) });
    expect(menu).toEqual([
      { name: '홈', path: '/', page: P },
      { name: TOOLS, sub: [{ name: 'WINUS', path: '/winus', page: P }] },
    ]);
  });

  test("첫 화면(path: '/') 기능은 sub 를 적어도 낱개로 맨 앞에 온다", () => {
    const menu = buildMenu({ home: feature('홈', { path: '/', sub: TOOLS }), winus: feature('WINUS', { sub: TOOLS }) });
    expect(menu).toEqual([
      { name: '홈', path: '/', page: P },
      { name: TOOLS, sub: [{ name: 'WINUS', path: '/winus', page: P }] },
    ]);
  });
});
