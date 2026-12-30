/* 상태바 — 셸 파일이다.
   왼쪽에 「조직 이름 › 제목」과 기준 시각을 한 줄로 두고, 오른쪽에 화면 고유 단추를 둔다.
   기능이 카테고리 안에 있으면 「조직 이름 › 카테고리 › 제목」이고, 하위 기능이면 기능 이름이 한 칸 더 붙는다.
   하위 사이드바 안의 기능이면 조직 이름 다음에 하위 사이드바 이름이 붙고, 카테고리는 하위 사이드바 안의 카테고리다.
   하위 사이드바 · 카테고리 · 기능 이름을 누르면 그 안의 처음 열리는 기능으로 간다. 페이지가 상태바를 직접 꾸려도 되지만 상태바 틀(header.topbar), 제목(h1),
   알림 종(AlertBell) 셋은 남겨야 한다. 그래야 모든 화면에서 알림 서랍이 같게 열린다.
   탭 제목은 DashboardLayout 이 title 로 정한다. */
import { Bell as BellIcon, ChevronDown, Clock, RefreshCw, type LucideIcon } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useDrawer } from '../Drawer/Drawer';
import { findTrail, firstOpen } from '../menu';
import { useShell } from '../ShellContext';

export type StatusBarAction = {
  name: string;
  icon?: LucideIcon;
  onClick: () => void;
};

export type StatusBarProps = {
  /** 상태바 제목 */
  title: string;
  /** 기준 시각 문구. 데이터를 받은 뒤 넘긴다. 요소마다 시각이 달라 한 시각으로 말할 수 없으면 "-" */
  asof?: string;
  /** 기준 시각 앞 시계에 뜨는 갱신 주기(예: "매일 자정 자동 갱신") */
  cycle?: string;
  /** 새로고침 단추를 누르면 실행할 함수. 주면 단추를 둔다 */
  refresh?: () => void;
  /** 상태바 오른쪽에 붙는 화면 고유 단추. 이름과 아이콘만 받는다 — 모양은 셸이 정한다 */
  actions?: StatusBarAction[];
};

const REFRESH_LABEL = '새로고침';
const REFRESH_TIP = '지금 다시 불러오기';

/* 알림 종은 모든 페이지에 있다. 건수 배지는 「안 본 것이 남았다」는 뜻이라 의미색(--bad)을 쓴다 */
export function AlertBell() {
  const drawer = useDrawer();
  return (
    <button
      className="icon-btn side-toggle"
      type="button"
      ref={drawer.bellRef}
      aria-controls="side"
      aria-expanded={drawer.open}
      aria-label="알림"
      title="알림"
      onClick={drawer.toggle}
    >
      <BellIcon size={14} className="ic" />
      {drawer.count > 0 && <span className="cnt">{drawer.count}</span>}
    </button>
  );
}

export default function StatusBar({ title, asof, cycle, refresh, actions }: StatusBarProps) {
  const { menu, config } = useShell();
  const { pathname } = useLocation();

  /* 경로 표시는 지금 주소가 메뉴에 있을 때만 붙인다. 없는 길을 지어내지 않는다 */
  const trail = findTrail(menu, pathname);
  const subFirst = trail?.sub && firstOpen(trail.sub);
  const categoryFirst = trail?.category && firstOpen(trail.category);
  const parentFirst = trail?.parent && firstOpen(trail.parent);

  return (
    <header className="topbar">
      <div className="lead">
        <div className="ttl">
          {trail && (
            <span className="crumb">
              {config.org}
              <ChevronDown size={12} className="ic cv" />
            </span>
          )}
          {trail?.sub && subFirst && (
            <Link className="crumb is-link" to={subFirst.path}>
              {trail.sub.name}
              <ChevronDown size={12} className="ic cv" />
            </Link>
          )}
          {trail?.category && categoryFirst && (
            <Link className="crumb is-link" to={categoryFirst.path}>
              {trail.category.cat}
              <ChevronDown size={12} className="ic cv" />
            </Link>
          )}
          {trail?.parent && parentFirst && (
            <Link className="crumb is-link" to={parentFirst.path}>
              {trail.parent.name}
              <ChevronDown size={12} className="ic cv" />
            </Link>
          )}
          <h1>{title}</h1>
        </div>
        {asof && (
          <div className="asof">
            {/* 갱신 주기는 매일 읽을 값이 아니라 한 번 알면 되는 값이라 시계 툴팁에 둔다.
                주기가 없으면 빈 툴팁을 달지 않는다 */}
            <span className="cyc" {...(cycle && { title: cycle, 'aria-label': cycle, tabIndex: 0 })}>
              <Clock size={11} className="ic bold" />
            </span>
            <span>{asof}</span>
            {/* 새로고침은 기준 시각 줄에 붙는다. 다시 받는 대상이 그 줄이 말하는 시각이다 */}
            {refresh && (
              <button className="asof-refresh" type="button" aria-label={REFRESH_LABEL} title={REFRESH_TIP} onClick={refresh}>
                <RefreshCw size={12} className="ic" />
              </button>
            )}
          </div>
        )}
      </div>
      <span className="spacer" />
      {actions?.map(({ name, icon: Icon, onClick }) => (
        <button className="btn-ghost" type="button" key={name} onClick={onClick}>
          {Icon && <Icon size={14} className="ic" />}
          {name}
        </button>
      ))}
      {/* 기준 시각 줄이 없으면 새로고침은 오른쪽 아이콘 줄로 간다 */}
      {refresh && !asof && (
        <button className="icon-btn" type="button" aria-label={REFRESH_LABEL} title={REFRESH_TIP} onClick={refresh}>
          <RefreshCw size={14} className="ic" />
        </button>
      )}
      <AlertBell />
    </header>
  );
}
