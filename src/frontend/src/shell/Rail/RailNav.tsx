/* 사이드바 기능 목록 — 「본부 기능」 무리 하나에 메뉴 목록을 그린다.
   지금 보는 항목은 현재 주소와 path 를 맞춰 스스로 켠다. 손으로 적지 않는다.
   하위 사이드바를 여는 기능(SubMenuItem)을 누르면 무리 안을 그 기능의 목록으로 바꾸고, 맨 위에 「전체 메뉴」 줄을 둔다. */
import { ChevronDown, ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { Fragment, useState, type MouseEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  findTrail,
  firstOpen,
  isActive,
  isCategory,
  isOpenItem,
  isParent,
  isSub,
  type MenuCategory,
  type MenuEntry,
  type MenuItem,
  type MenuNode,
  type SubEntry,
  type SubMenuItem,
} from '../menu';
import { useShell } from '../ShellContext';
import { useRailSections } from '../sections';

/* 대시보드 주인이 본부일 수도 팀일 수도 있다. 조직 이름 끝에서 단위를 읽는다 */
export function unitOf(org: string): string {
  const m = org.match(/(본부|팀|실|부|센터|그룹)$/);
  return m ? m[1] : '본부';
}

const LOCKED_NOTE = '접근 권한이 없습니다. 본부 관리자에게 요청하세요.';

function NavItem({ item }: { item: MenuItem }) {
  const { pathname } = useLocation();

  /* 권한 없는 기능은 감추지 않고 잠금으로 보여 준다. 지우면 그런 기능이 있다는 것조차
     알 수 없다. 잠긴 이유를 툴팁에 붙인다 — 흐린 글자만으로는 고장으로 읽힌다 */
  if (!isOpenItem(item)) {
    return (
      <button className="nav-item is-locked" type="button" aria-disabled="true" title={`${item.name}. ${LOCKED_NOTE}`}>
        <span className="nm">{item.name}</span>
        <Lock size={12} className="ic lock" />
      </button>
    );
  }

  const on = isActive(item, pathname);
  return (
    <>
      <Link to={item.path} className={`nav-item${on ? ' is-on' : ''}`} title={item.name} aria-current={on ? 'page' : undefined}>
        <span className="nm">{item.name}</span>
        {item.marker && <span className="mk">{item.marker}</span>}
      </Link>
      {on && <PageToc />}
    </>
  );
}

/* 지금 보는 페이지가 알린 절 목록. 켜진 기능 바로 아래에 한 칸 더 들여 그린다(sections.tsx).
   절이 하나뿐이면 그리지 않는다. 목록이 제목을 되풀이할 뿐이다 */
function PageToc() {
  const { sections, active, go } = useRailSections();
  if (sections.length < 2) return null;
  return (
    <ul className="nav-toc" aria-label="이 화면의 절">
      {sections.map((s) => (
        <Fragment key={s.id}>
          {s.divider && <li className="nav-toc-sep" aria-hidden="true" />}
          <li>
            <button
              type="button"
              className={`nav-toc-item${s.id === active ? ' is-on' : ''}`}
              aria-current={s.id === active ? 'location' : undefined}
              title={s.note ? `${s.label} (${s.note})` : s.label}
              onClick={() => go(s.id)}
            >
              {s.label}
              {s.note && <span className="note"> ({s.note})</span>}
            </button>
          </li>
        </Fragment>
      ))}
    </ul>
  );
}

/* 하위 사이드바를 여는 기능 — 전체 메뉴에서는 한 줄만 그린다. 누르면 그 안에서 처음 열리는 기능으로 가며 하위 목록을 연다.
   지금 보는 화면이 그 안에 있으면 이 줄을 켠다. 「전체 메뉴」로 돌아와도 어디에 있는지 보인다 */
function NavSub({ node, onOpen }: { node: SubMenuItem; onOpen: (node: SubMenuItem) => void }) {
  const { pathname } = useLocation();
  const first = firstOpen(node);
  /* 안의 기능이 모두 잠겼으면 잠긴 기능처럼 자물쇠와 이유를 보인다 */
  if (!first) {
    return (
      <div className="nav-item is-sub is-locked" aria-disabled="true" title={`${node.name}. ${LOCKED_NOTE}`}>
        <span className="nm">{node.name}</span>
        <Lock size={12} className="ic lock" />
      </div>
    );
  }
  const inside = findTrail([node], pathname) !== undefined;
  /* 새 탭으로 여는 클릭(Ctrl · Shift · Cmd · 가운데 단추)은 이 탭의 사이드바를 바꾸지 않는다 */
  const open = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
    onOpen(node);
  };
  return (
    <Link to={first.path} className={`nav-item is-sub${inside ? ' is-on' : ''}`} title={node.name} onClick={open}>
      <span className="nm">{node.name}</span>
      <ChevronRight size={13} className="ic go" />
    </Link>
  );
}

/* 기능 하나 — 낱개 기능이면 NavItem 하나, 하위 기능을 가진 기능이면 머리 줄과 그 아래 한 칸 들여쓴 하위 기능이다.
   머리 줄은 눌리면 처음 열리는 하위 기능으로 가고, 하위 기능이 모두 잠겼으면 눌리지 않는 이름만 둔다 */
function NavNode({ node, onOpen }: { node: MenuNode | SubMenuItem; onOpen: (node: SubMenuItem) => void }) {
  const { pathname } = useLocation();
  if (isSub(node)) return <NavSub node={node} onOpen={onOpen} />;
  if (!isParent(node)) return <NavItem item={node} />;

  const first = firstOpen(node);
  const inside = node.items.some((item) => isOpenItem(item) && isActive(item, pathname));
  return (
    <div className="nav-parent">
      {first ? (
        <Link to={first.path} className={`nav-item is-parent${inside ? ' is-inside' : ''}`} title={`${node.name} — ${first.name} 열기`}>
          <span className="nm">{node.name}</span>
        </Link>
      ) : (
        <div className="nav-item is-parent is-locked">
          <span className="nm">{node.name}</span>
        </div>
      )}
      <div className="nav-children">
        {node.items.map((item, k) => (
          <NavItem item={item} key={k} />
        ))}
      </div>
    </div>
  );
}

/* 카테고리 이름 — 눌리면 그 안에서 처음 열리는 기능으로 간다. 열리는 기능이 없으면 라벨로만 둔다 */
function CategoryLabel({ category }: { category: MenuCategory }) {
  const first = firstOpen(category);
  return first ? (
    <Link to={first.path} className="nav-cat is-link" title={`${category.cat} — ${first.name} 열기`}>
      {category.cat}
    </Link>
  ) : (
    <div className="nav-cat">{category.cat}</div>
  );
}

/* 전체 메뉴에서 이름으로 하위 사이드바를 찾는다. 하위 사이드바는 낱개로 두거나 카테고리 안에 둔다 */
function findSub(menu: MenuEntry[], name: string): SubMenuItem | undefined {
  const nodes = menu.flatMap((entry) => (isCategory(entry) ? entry.items : [entry]));
  return nodes.find((node): node is SubMenuItem => isSub(node) && node.name === name);
}

export default function RailNav() {
  const { menu, config } = useShell();
  const location = useLocation();
  const { pathname } = location;
  /* 무리 접힘은 저장하지 않는다. 저장하면 한 번 접은 사람에게는 영영 접혀 있고,
     지금 보는 화면이 이 안에 있어 접힌 채로 열면 어디에 있는지가 안 보인다 */
  const [closed, setClosed] = useState(false);

  /* 열린 하위 사이드바. 주소가 바뀌면 새 주소가 든 하위 사이드바(없으면 전체 메뉴)로 맞춘다.
     「전체 메뉴」를 누르면 주소는 그대로 두고 이 값만 비운다. 화면을 옮기지 않고 다른 메뉴를 고르려는 동작이다.
     지금 화면으로 가는 링크를 눌러 주소가 그대로인 이동도 다시 맞춘다. 페이지가 주소의 검색 조건이나 # 뒤만 바꾸는
     이동(필터 · 탭)은 메뉴를 고른 것이 아니므로 맞추지 않는다.
     열린 하위 사이드바는 이름으로 들고, 그릴 때마다 지금 메뉴에서 다시 찾는다. 메뉴가 바뀌어도 옛 목록을 그리지 않는다 */
  const trailSub = findTrail(menu, pathname)?.sub?.name;
  const where = pathname + location.search + location.hash;
  const [seen, setSeen] = useState({ key: location.key, pathname, where });
  const [openName, setOpenName] = useState<string | undefined>(trailSub);
  if (seen.key !== location.key) {
    setSeen({ key: location.key, pathname, where });
    if (seen.pathname !== pathname || seen.where === where) setOpenName(trailSub);
  }
  const open = openName === undefined ? undefined : findSub(menu, openName);
  const openSub = (node: SubMenuItem) => setOpenName(node.name);
  const entries: (MenuEntry | SubEntry)[] = open ? open.sub : menu;

  return (
    <nav className="rail-nav" aria-label={`${unitOf(config.org)} 기능`}>
      <div className={`nav-group${closed ? ' is-closed' : ''}`}>
        <button className="nav-label is-toggle" type="button" aria-expanded={!closed} onClick={() => setClosed((c) => !c)}>
          <span className="txt">{unitOf(config.org)} 기능</span>
          <ChevronDown size={11} className="ic cv" />
        </button>
        {open && (
          <button className="nav-item nav-back" type="button" title="전체 메뉴로 돌아가기" onClick={() => setOpenName(undefined)}>
            <ChevronLeft size={13} className="ic" />
            <span className="nm">전체 메뉴</span>
          </button>
        )}
        {entries.map((entry, i) =>
          isCategory(entry) ? (
            <div className="nav-sub-wrap" key={`cat-${i}`}>
              <CategoryLabel category={entry} />
              <div className="nav-sub">
                {entry.items.map((item, j) => (
                  <NavNode node={item} key={`${i}-${j}`} onOpen={openSub} />
                ))}
              </div>
            </div>
          ) : (
            <NavNode node={entry} key={`item-${i}`} onOpen={openSub} />
          ),
        )}
      </div>
    </nav>
  );
}
