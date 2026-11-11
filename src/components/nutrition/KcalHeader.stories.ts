import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import KcalHeader from './KcalHeader.vue'

const meta = {
  title: 'Nutrition/KcalHeader',
  component: KcalHeader,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=16-181' },
  },
  args: { consumed: 1522, goal: 2650 },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof KcalHeader>

export default meta
type Story = StoryObj<typeof meta>

const dashLength = (el: Element | null) => Number(el?.getAttribute('stroke-dasharray')?.split(' ')[0])

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('1128')).toBeInTheDocument()
    await expect(canvas.getByText('Zbývá')).toBeInTheDocument()
    await expect(canvas.getByText('1522')).toBeInTheDocument()
    await expect(canvas.getByText('Zkonzumováno')).toBeInTheDocument()
    await expect(canvas.getByText('2650')).toBeInTheDocument()
    await expect(canvas.getByText('Cíl')).toBeInTheDocument()
    const progress = canvasElement.querySelector('.kcal-header__progress')
    await expect(dashLength(progress)).toBeCloseTo((1522 / 2650) * 100, 2)
    await expect(getComputedStyle(progress!).stroke).toBe('rgb(1, 102, 237)')
    await expect(getComputedStyle(canvasElement.querySelector('.kcal-header__track')!).stroke).toBe('rgb(212, 218, 232)')
  },
}

export const NothingConsumed: Story = {
  args: { consumed: 0 },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('0')).toBeInTheDocument()
    await expect(canvas.getAllByText('2650')).toHaveLength(2)
    await expect(canvasElement.querySelector('.kcal-header__progress')).toBeNull()
    await expect(canvasElement.querySelector('.kcal-header__track')).toBeInTheDocument()
  },
}

export const GoalExceeded: Story = {
  args: { consumed: 3100 },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('3100')).toBeInTheDocument()
    await expect(canvas.getByText('Zbývá').previousElementSibling).toHaveTextContent('0')
    await expect(dashLength(canvasElement.querySelector('.kcal-header__progress'))).toBe(100)
  },
}
