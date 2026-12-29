import type { Task } from './plan.ts'

// Fictional studio records for offline practice. The URLs identify the records
// and the locators contain their entire text. Nothing needs to be fetched.
export function practiceTasks(): Task[] {
  const bank: Task[] = []
  const groups = [
    ['support', 4, 'loan kits', 'Can we fill the request for', 'dispatch'],
    ['market', 3, 'survey responses', 'Did the field team reach its target of', 'analysis'],
    ['product', 3, 'test seats', 'Can the pilot accommodate', 'enrollment'],
  ] as const
  const sites = [
    'Quillfen',
    'Reedglass',
    'Mallowmere',
    'Thistledale',
    'Birchloop',
    'Fernquay',
    'Larkmill',
  ]
  for (const [group, [persona, quick, unit, question, use]] of groups.entries()) {
    for (let i = 0; i < (persona === 'product' ? 6 : 7); i++) {
      const id = persona[0].toUpperCase() + '0' + (i + 1)
      const deep = i >= quick
      const site = sites[(i + group) % sites.length]
      const target = 12 + 9 * group + i
      const total = target + [2, -3, 0, -1][(i + group) % 4]
      const rooms = ['Loft', 'Atrium', 'Annex', 'Gallery']
      const [first, second, low, closed] = rooms.map((_, j) => rooms[(i + j + group) % 4])
      const rows = deep
        ? [
            `Inventory. ${first} has ${target + 3}, ${second} has ${target}, ${low} has ${target - 1} and ${closed} has ${target + 7} ${unit}.`,
            `Eligibility. All rooms except ${closed} are cleared for ${use}.`,
          ]
        : [`Count. ${site} has ${total} ${unit} available for ${use}.`]
      const qualified = total >= target
      const criteria = deep
        ? [
            `Includes ${first} and ${second} because both meet the inclusive minimum and are cleared.`,
            `Excludes ${low} because it falls one short.`,
            `Excludes ${closed} because it lacks clearance.`,
          ]
        : [`Reports ${total} ${unit}.`, `Concludes the target is ${qualified ? 'met' : 'missed'}.`]
      bank.push({
        id,
        persona,
        asOf: '2026-01-15',
        track: deep ? 'research' : 'quick',
        goal:
          '[Synthetic practice] ' +
          (deep
            ? `At ${site}, list every room cleared for ${use} with at least ${target} ${unit}. Explain each exclusion and cite both studio records.`
            : `${question} ${target} ${unit} at ${site}? Give the available count and cite the studio record.`),
        answer: deep
          ? `${first} and ${second} qualify. ${low} has only ${target - 1} ${unit}. ${closed} lacks clearance.`
          : `${qualified ? 'Yes' : 'No'}. The count is ${total} ${unit} against a target of ${target}.`,
        expectedSet: deep ? [first, second] : [],
        checks: criteria.map((criterion, j) => ({
          id: 'c' + (j + 1),
          criterion,
          critical: true,
          sources: deep ? [[1, 2], [1], [2]][j] : [1],
        })),
        sources: rows.map((locator, j) => ({
          url: `https://example.org/practice/${id}/${j + 1}`,
          title: `Synthetic · ${site} studio · Record ${j + 1}`,
          locator,
        })),
        nearMiss: deep
          ? `Omitting ${second} ignores that exactly ${target} meets the minimum.`
          : `Reporting ${total + 1} overstates the count by one.`,
        alternative: deep
          ? 'Accept either order and equivalent explanations.'
          : 'Accept the count in words or digits.',
      })
    }
  }
  return bank
}
