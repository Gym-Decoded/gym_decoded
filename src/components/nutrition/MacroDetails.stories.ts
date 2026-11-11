import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import MacroDetails from './MacroDetails.vue'

const meta = {
  title: 'Nutrition/MacroDetails',
  component: MacroDetails,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=43-503' },
  },
  args: { 'onUpdate:expanded': fn() },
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
    const toggle = canvas.getByRole('button', { name: 'Skrýt podrobnosti' })
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(document.getElementById(toggle.getAttribute('aria-controls')!)).toBeVisible()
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
    await userEvent.click(canvas.getByRole('button', { name: 'Podrobnosti maker' }))
    await expect(args['onUpdate:expanded']).toHaveBeenCalledWith(true)
    await expect(canvas.getByTestId('state')).toHaveTextContent('true')
    const toggle = canvas.getByRole('button', { name: 'Skrýt podrobnosti' })
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(canvas.getAllByRole('progressbar')).toHaveLength(8)
    toggle.focus()
    await userEvent.keyboard('{Enter}')
    await expect(args['onUpdate:expanded']).toHaveBeenLastCalledWith(false)
    await expect(canvas.getByTestId('state')).toHaveTextContent('false')
    await expect(canvas.getByRole('button', { name: 'Podrobnosti maker' })).toHaveAttribute('aria-expanded', 'false')
  },
}
