/** Search, filters and sorting for the list on the home page. The address holds the state. */
import { DEFAULT_SORT, FIELDS, matches, parseState, toSearch, type FilterState, type RowFacts } from './filter-state.ts'

const form = document.querySelector<HTMLFormElement>('.filters')
const body = document.querySelector<HTMLTableSectionElement>('.catalog tbody')

if (form && body) {
  const control = (name: string) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement
  const count = form.querySelector<HTMLElement>('.count')!
  const clear = form.querySelector<HTMLButtonElement>('button')!

  const rows = [...body.rows].map(element => {
    const { platform = '', kind = '', language = '', challenge = '', activity = '', name = '' } = element.dataset
    const facts: RowFacts = {
      text: `${element.cells[0]!.textContent} ${platform} ${language}`.toLowerCase(),
      platform: platform.split('|'), kind, language, challenge: challenge.split('|'),
    }
    return { element, facts, activity, name }
  })

  const byName = [...rows].sort((a, b) => a.name.localeCompare(b.name, 'en'))
  const order = {
    stars: rows,
    name: byName,
    activity: [...byName].sort((a, b) => (a.activity === b.activity ? 0 : a.activity < b.activity ? 1 : -1)),
  }

  const readForm = (): FilterState => ({
    ...parseState(''),
    ...Object.fromEntries(['q', ...FIELDS, 'sort'].map(name => [name, control(name).value])),
  })

  const show = (s: FilterState) => {
    let left = 0
    for (const row of order[s.sort]) {
      const visible = matches(row.facts, s)
      row.element.hidden = !visible
      if (visible) left++
      body.append(row.element)
    }
    const filtered = toSearch({ ...s, sort: DEFAULT_SORT }) !== ''
    count.textContent = !filtered ? '' : left === 0 ? 'No projects match' : `${left} project${left === 1 ? '' : 's'}`
    clear.hidden = !filtered
  }

  const fromAddress = () => {
    const s = parseState(location.search)
    for (const [name, value] of Object.entries(s)) {
      control(name).value = value
      // A value the list does not offer leaves a select empty: treat it as "Any".
      if (control(name).value !== value) control(name).value = ''
    }
    show(readForm())
  }

  const apply = (how: 'pushState' | 'replaceState') => {
    const s = readForm()
    history[how](null, '', location.pathname + toSearch(s))
    show(s)
  }

  // Typing replaces the address, so Back does not step through single letters.
  control('q').addEventListener('input', () => apply('replaceState'))
  for (const name of [...FIELDS, 'sort']) control(name).addEventListener('change', () => apply('pushState'))
  form.addEventListener('submit', event => event.preventDefault())
  clear.addEventListener('click', () => {
    for (const name of ['q', ...FIELDS]) control(name).value = ''
    apply('pushState')
    control('q').focus()
  })
  addEventListener('popstate', fromAddress)

  form.hidden = false
  fromAddress()
}
