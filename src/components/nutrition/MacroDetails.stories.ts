import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { nextTick, ref } from 'vue'
import { expect, fn, waitFor } from 'storybook/test'
import MacroDetails from './MacroDetails.vue'

const meta = {
  title: 'Nutrition/MacroDetails',
  component: MacroDetails,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=43-503' },
  },
  args: {
    groups: [
      {
        macro: 'protein',
        title: 'Bílkoviny',
        items: [
          { label: 'Živočišné bílkoviny', current: 32, goal: 100 },
          { label: 'Rostlinné bílkoviny', current: 19, goal: 59 },
        ],
      },
      {
        macro: 'carbs',
        title: 'Sacharidy',
        items: [
          { label: 'Cukry', current: 24, goal: 50 },
          { label: 'Vláknina', current: 12, goal: 30 },
          { label: 'Škroby', current: 86, goal: 200 },
        ],
      },
      {
        macro: 'fat',
        title: 'Tuky',
        items: [
          { label: 'Nasycené mastné kyseliny', current: 6, goal: 20 },
          { label: 'Mononenasycené tuky', current: 10, goal: 35 },
          { label: 'Polynenasycené tuky', current: 6, goal: 25 },
        ],
      },
    ],
    'onUpdate:expanded': fn(),
  },
  decorators: [() => ({ template: '<div style="width: 329px"><story /></div>' })],
} satisfies Meta<typeof MacroDetails>

export default meta
type Story = StoryObj<typeof meta>

export const Collapsed: Story = {
  args: { expanded: false },
  play: async ({ canvas, canvasElement }) => {
    const toggle = canvas.getByRole('button', { name: 'Podrobnosti maker' })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(getComputedStyle(toggle).color).toBe('rgb(25, 74, 138)')
    await expect(getComputedStyle(toggle.querySelector('.app-icon')!).transform).toBe('none')
    await expect(canvasElement.querySelector('.macro-details__panel')).not.toBeVisible()
    await expect(canvas.queryAllByRole('progressbar')).toHaveLength(0)
  },
}

export const Expanded: Story = {
  args: { expanded: true },
  play: async ({ canvas }) => {
    const toggles = canvas.getAllByRole('button', { name: 'Skrýt podrobnosti' })
    await expect(toggles).toHaveLength(2)
    const [toggle, bottomToggle] = toggles as [HTMLElement, HTMLElement]
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const panel = document.getElementById(toggle.getAttribute('aria-controls')!)!
    await expect(panel).toBeVisible()
    await expect(panel).toContainElement(bottomToggle)
    await expect(getComputedStyle(toggle.querySelector('.app-icon')!).transform).toBe('matrix(-1, 0, 0, -1, 0, 0)')
    const title = canvas.getByText('Bílkoviny')
    await expect(getComputedStyle(title).textTransform).toBe('uppercase')
    await expect(canvas.getByText('Sacharidy')).toBeInTheDocument()
    await expect(canvas.getByText('Tuky')).toBeInTheDocument()
    await expect(canvas.getAllByRole('progressbar')).toHaveLength(8)
    await expect(canvas.getByText('32 / 100 g')).toBeInTheDocument()
    const sugar = canvas.getByRole('progressbar', { name: 'Cukry' })
    await expect(sugar.querySelector<HTMLElement>('.nutrient-bar__fill')!.style.width).toBe('48%')
    await expect(getComputedStyle(sugar.querySelector('.nutrient-bar__fill')!).backgroundColor).toBe('rgb(43, 187, 176)')
    await expect(canvas.getByRole('note')).toHaveTextContent('U některých potravin nevedeme rozšiřující údaje.')
  },
}

export const CustomGroups: Story = {
  args: {
    expanded: true,
    groups: [{ macro: 'fat', title: 'Tuky', items: [{ label: 'Omega-3', current: 2, goal: 4 }] }],
  },
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('progressbar')).toHaveLength(1)
    await expect(canvas.getByText('2 / 4 g')).toBeInTheDocument()
    await expect(canvas.queryByText('Bílkoviny')).toBeNull()
  },
}

export const Columns: Story = {
  args: {
    expanded: true,
    columns: ['protein', 'carbs', 'fat'],
    groups: [
      { macro: 'carbs', title: 'Sacharidy', items: [{ label: 'Cukry', current: 24, goal: 50 }, { label: 'Vláknina', current: 12, goal: 30 }] },
      { macro: 'fat', title: 'Tuky', items: [{ label: 'Nasycené mastné kyseliny', current: 6, goal: 20 }] },
      { macro: 'protein', title: 'Další', fullWidth: true, items: [{ label: 'Sůl', current: 3, goal: 5 }] },
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    const cells = (macro: string) => [...canvasElement.querySelectorAll<HTMLElement>(`.macro-details__cell[data-macro="${macro}"]`)]
    await expect(cells('protein')).toHaveLength(0)
    await expect(cells('carbs').map((c) => c.textContent)).toEqual([expect.stringContaining('Cukry'), expect.stringContaining('Vláknina')])
    await expect(cells('fat')[0]).toHaveTextContent('Nasycené mastné kyseliny')
    const columns = canvasElement.querySelector<HTMLElement>('.macro-details__columns')!
    const carbLeft = cells('carbs')[0]!.getBoundingClientRect().left
    await expect(cells('fat')[0]!.getBoundingClientRect().left).toBeGreaterThan(carbLeft)
    // The wrapped fat label must not push its bar below the sugar bar in the same row.
    const sugarBar = canvas.getByRole('progressbar', { name: 'Cukry' }).getBoundingClientRect()
    const fatBar = canvas.getByRole('progressbar', { name: 'Nasycené mastné kyseliny' }).getBoundingClientRect()
    await expect(fatBar.top).toBe(sugarBar.top)
    // Bars fill their column, so they grow with the available width.
    await expect(sugarBar.width).toBe(cells('carbs')[0]!.getBoundingClientRect().width)
    // Unrelated nutrients follow the columns as a full-width row.
    const salt = canvas.getByRole('progressbar', { name: 'Sůl' })
    await expect(salt.getBoundingClientRect().top).toBeGreaterThan(columns.getBoundingClientRect().bottom)
    await expect(salt.getBoundingClientRect().width).toBe(columns.getBoundingClientRect().width)
    await expect(canvas.getByText('Další')).toBeInTheDocument()
    await expect(canvas.queryByText('Sacharidy')).toBeNull()
  },
}

export const ToggleWithVModel: Story = {
  args: { expanded: false },
  render: (args) => ({
    components: { MacroDetails },
    setup() {
      const expanded = ref(args.expanded ?? false)
      return { args, expanded }
    },
    template: '<MacroDetails v-bind="args" v-model:expanded="expanded" /><output data-testid="state">{{ expanded }}</output>',
  }),
  play: async ({ canvas, userEvent, args }) => {
    const toggle = canvas.getByRole('button', { name: 'Podrobnosti maker' })
    const panel = document.getElementById(toggle.getAttribute('aria-controls')!)!
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    async function expectSlideTransition() {
      // Vue can finish a transition on its timeout before the browser emits transitionend.
      await nextTick()
      const { transitionProperty, transitionDuration } = getComputedStyle(panel)
      if (reducedMotion) {
        await expect(transitionDuration).toBe('0s')
      } else {
        await expect(transitionProperty).toBe('grid-template-rows')
        await expect(Number.parseFloat(transitionDuration)).toBeGreaterThan(0)
      }
    }

    toggle.click()
    await expectSlideTransition()
    await expect(args['onUpdate:expanded']).toHaveBeenCalledWith(true)
    await expect(canvas.getByTestId('state')).toHaveTextContent('true')
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(canvas.getAllByRole('progressbar')).toHaveLength(8)
    await waitFor(() => expect(panel).not.toHaveClass('macro-details-slide-enter-active'))
    await expect(panel).toBeVisible()

    const bottomToggle = canvas.getAllByRole('button', { name: 'Skrýt podrobnosti' })[1]!
    bottomToggle.focus()
    bottomToggle.click()
    await expectSlideTransition()
    await expect(args['onUpdate:expanded']).toHaveBeenLastCalledWith(false)
    await expect(canvas.getByTestId('state')).toHaveTextContent('false')
    await expect(toggle).toHaveFocus()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(panel).not.toBeVisible())

    await userEvent.keyboard('{Enter}')
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await userEvent.keyboard('{Enter}')
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  },
}
