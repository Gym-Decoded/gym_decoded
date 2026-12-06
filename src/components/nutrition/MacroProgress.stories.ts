import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import MacroProgress from './MacroProgress.vue'

const meta = {
  title: 'Nutrition/MacroProgress',
  component: MacroProgress,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=16-114' },
  },
  argTypes: {
    macro: { control: 'inline-radio', options: ['protein', 'fat', 'carbs'] },
  },
} satisfies Meta<typeof MacroProgress>

export default meta
type Story = StoryObj<typeof meta>

const fillOf = (bar: HTMLElement) => bar.querySelector<HTMLElement>('.nutrient-bar__fill')!

export const Protein: Story = {
  args: { macro: 'protein', current: 51, goal: 159 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Protein')).toBeInTheDocument()
    await expect(canvas.getByText('51 / 159g')).toBeInTheDocument()
    const bar = canvas.getByRole('progressbar', { name: 'Protein' })
    await expect(bar).toHaveAttribute('aria-valuenow', '51')
    await expect(bar).toHaveAttribute('aria-valuemax', '159')
    await expect(bar.getBoundingClientRect().width).toBe(100)
    await expect(parseFloat(fillOf(bar).style.width)).toBeCloseTo((51 / 159) * 100, 3)
    await expect(getComputedStyle(fillOf(bar)).backgroundColor).toBe('rgb(255, 179, 62)')
    await expect(getComputedStyle(bar).backgroundColor).toBe('rgb(212, 218, 232)')
  },
}

export const Fat: Story = {
  args: { macro: 'fat', current: 22, goal: 80 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Tuky')).toBeInTheDocument()
    await expect(canvas.getByText('22 / 80g')).toBeInTheDocument()
    const bar = canvas.getByRole('progressbar', { name: 'Tuky' })
    await expect(fillOf(bar).style.width).toBe('27.5%')
    await expect(getComputedStyle(fillOf(bar)).backgroundColor).toBe('rgb(109, 12, 142)')
  },
}

export const Carb: Story = {
  args: { macro: 'carbs', current: 122, goal: 286 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Sacharidy')).toBeInTheDocument()
    await expect(canvas.getByText('122 / 286g')).toBeInTheDocument()
    const bar = canvas.getByRole('progressbar', { name: 'Sacharidy' })
    await expect(parseFloat(fillOf(bar).style.width)).toBeCloseTo((122 / 286) * 100, 3)
    await expect(getComputedStyle(fillOf(bar)).backgroundColor).toBe('rgb(43, 187, 176)')
  },
}

export const Fill: Story = {
  args: { macro: 'carbs', current: 122, goal: 286, fill: true },
  decorators: [() => ({ template: '<div style="width: 240px"><story /></div>' })],
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('progressbar', { name: 'Sacharidy' }).getBoundingClientRect().width).toBe(240)
  },
}

export const GoalExceeded: Story = {
  args: { macro: 'protein', current: 180, goal: 159 },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('180 / 159g')).toBeInTheDocument()
    const bar = canvas.getByRole('progressbar', { name: 'Protein' })
    await expect(fillOf(bar).style.width).toBe('100%')
    await expect(bar).toHaveAttribute('aria-valuenow', '159')
    await expect(getComputedStyle(fillOf(bar)).backgroundColor).toBe('rgb(255, 179, 62)')
  },
}

export const TwentyPercentOverGoal: Story = {
  args: { macro: 'protein', current: 180, goal: 150 },
  play: async ({ canvas }) => {
    const bar = canvas.getByRole('progressbar', { name: 'Protein' })
    const danger = 'rgb(191, 32, 46)'
    await expect(bar).toHaveAttribute('aria-valuetext', '180 z 150, cíl překročen nejméně o 20 %')
    await expect(fillOf(bar).style.width).toBe('100%')
    await expect(getComputedStyle(fillOf(bar)).backgroundColor).toBe(danger)
    await expect(getComputedStyle(canvas.getByText('Protein')).color).toBe(danger)
    await expect(getComputedStyle(canvas.getByText('180 / 150g')).color).toBe(danger)
  },
}
