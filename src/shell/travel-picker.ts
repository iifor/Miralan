import type { TravelDestination } from '@/systems/scenes/scene-manager';
import './travel-picker.css';

const labels = { gate: '跨洲大传送阵', altar: '村镇祭坛', ink: '村镇墨池', mark: '墨迹标记', waypoint: '野外传送点' };
const available = (d: TravelDestination) => !d.here && !d.lockedReason;
const distance = (m: number) => m >= 1000 ? `${(m / 1000).toFixed(1)} 公里` : `${Math.round(m)} 米`;

export function travelPickerPage(ink: boolean): string {
  return `<section class="travel-picker" aria-labelledby="travel-title">
    <h2 id="travel-title">${ink ? '玄墨传送阵' : '明澜传送阵'}</h2>
    <div class="travel-filters">
      <input type="search" aria-label="搜索传送点" placeholder="搜索地点、大洲或类型" />
      <label><input type="checkbox" checked /> 只看可传送</label>
    </div>
    <div class="travel-destinations" role="group" aria-label="传送目的地"></div>
    <p class="travel-selection" role="status">请选择目的地</p>
    <footer>
      <button type="button" data-a="back">返回</button>
      <button type="button" class="primary" data-travel-confirm disabled>确认传送</button>
    </footer>
  </section>`;
}

export function mountTravelPicker(
  root: HTMLElement,
  destinations: () => readonly TravelDestination[],
  depart: (id: string) => boolean,
): void {
  const search = root.querySelector<HTMLInputElement>('input[type=search]')!;
  const unlocked = root.querySelector<HTMLInputElement>('input[type=checkbox]')!;
  const list = root.querySelector<HTMLElement>('.travel-destinations')!;
  const summary = root.querySelector<HTMLElement>('.travel-selection')!;
  const confirm = root.querySelector<HTMLButtonElement>('[data-travel-confirm]')!;
  let selected: TravelDestination | undefined;
  let options = destinations();

  const names = new Map<string, string>();
  const measured = new Map<string, number>();
  const howFar = (d:TravelDestination) => (d.approximate && !measured.has(d.id) ? '约 ' : '') +
    distance(measured.get(d.id) ?? d.distance);
  const title = (d: TravelDestination) => names.get(d.id) ?? d.name;
  const empty = document.createElement('p');
  let rows: { d: TravelDestination; row: HTMLLabelElement; radio: HTMLInputElement; name: HTMLElement }[] = [];

  function updateSelection(): void {
    confirm.disabled = !selected;
    summary.textContent = !selected ? '请选择目的地' :
      selected.outside ? title(selected) + '有守卫。在城外渡灯落脚，灯边可换乘。' :
      '前往 ' + title(selected) + ' · 直线 ' + howFar(selected);
  }

  function filterRows(): void {
    const query = search.value.trim().toLocaleLowerCase();
    let any = false;
    for (const { d, row, radio } of rows) {
      const match = (!unlocked.checked || available(d)) &&
        [title(d), d.continent, labels[d.kind], d.outside ? '城外渡灯' : ''].join(' ').toLocaleLowerCase().includes(query);
      row.hidden = !match;
      if (match) any = true;
      else if (radio.checked) {
        radio.checked = false;
        selected = undefined;
      }
    }
    empty.hidden = any;
    empty.textContent = query ? '没有符合搜索条件的地点' : '暂无可传送的地点，可取消筛选查看解锁条件';
    updateSelection();
  }

  function showResults(): void {
    list.replaceChildren();
    list.scrollTop = 0;
    rows = [...options].sort((a, b) => Number(available(b)) - Number(available(a)) || a.distance - b.distance).map(d => {
      const row = document.createElement('label');
      row.className = 'travel-option';
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'travel-destination';
      radio.checked = d.id === selected?.id;
      radio.disabled = !available(d);
      radio.onchange = () => {
        selected = d;
        updateSelection();
      };
      const place = document.createElement('span');
      const name = document.createElement('strong');
      name.textContent = title(d);
      const details = document.createElement('small');
      details.textContent = (d.kind === 'gate' ? '' : d.continent + ' · ') + labels[d.kind];
      if (d.outside && !d.here) {
        details.textContent += ' · 城外渡灯';
        row.classList.add('outside');
      }
      place.append(name, details);
      const status = document.createElement('span');
      status.className = 'travel-option-status';
      status.textContent = d.here ? '当前所在' : d.lockedReason ?? howFar(d);
      row.append(radio, place, status);
      list.append(row);
      return { d, row, radio, name };
    });
    list.append(empty);
    filterRows();
  }

  // The worker resolves one name at a time. Keep input focus, selection and
  // scroll position intact while earlier stops return to the list.
  function fillNames(attempt = 0): void {
    if (!list.isConnected) return;
    let changed = false, pending = false;
    for (const { d, name, row } of rows) {
      if (!d.readName || names.has(d.id)) continue;
      const resolved = d.readName();
      if (!resolved) {
        pending = true;
        break;
      }
      names.set(d.id, resolved);
      const metres = d.readDistance?.();
      if (metres !== undefined && available(d)) {
        measured.set(d.id,metres);
        row.querySelector('.travel-option-status')!.textContent=howFar(d);
      }
      name.textContent = resolved;
      changed = true;
    }
    if (changed) filterRows();
    if (pending && attempt < 40 + rows.length * 2)
      window.setTimeout(() => fillNames(attempt + 1), 100);
  }

  search.oninput = unlocked.onchange = () => {
    list.scrollTop = 0;
    filterRows();
  };
  confirm.onclick = () => {
    const id = selected?.id;
    if (!id) return;
    options = destinations();
    const current = options.find(d => d.id === id && available(d));
    if (current && !!current.outside !== !!selected?.outside) {
      selected = current;
      showResults();
      summary.textContent = '守方有变。' + (current.outside ? '改在城外渡灯落脚' : '可以在城中落脚') + '，请再确认。';
      return;
    }
    if (current && depart(id)) return;
    selected = undefined;
    showResults();
    summary.textContent = '暂时无法前往，请重新选择目的地';
  };
  showResults();
  fillNames();
}
