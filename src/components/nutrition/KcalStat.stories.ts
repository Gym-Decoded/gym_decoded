import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import KcalStat from './KcalStat.vue'

const meta = {
  title: 'Nutrition/KcalStat',
  component: KcalStat,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=16-33' },
  },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md'] },
  },
  args: { value: 1128, label: 'Zbývá' },
} satisfies Meta<typeof KcalStat>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas }) => {
    const value = canvas.getByText('1128')
    const label = canvas.getByText('Zbývá')
    await expect(value).toHaveClass('text-heading-sm-d')
    await expect(getComputedStyle(value).fontSize).toBe('24px')
    await expect(getComputedStyle(label).color).toBe('rgb(118, 129, 152)')
  },
}

export const Goal: Story = {
  args: { value: 2650, label: 'Cíl' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('2650')).toBeInTheDocument()
    await expect(canvas.getByText('Cíl')).toBeInTheDocument()
  },
}

export const Large: Story = {
  args: { value: 1522, label: 'Zkonzumováno', size: 'md' },
  play: async ({ canvas }) => {
    const value = canvas.getByText('1522')
    await expect(value).toHaveClass('text-heading-md-d')
    await expect(getComputedStyle(value).fontSize).toBe('36px')
    await expect(getComputedStyle(value).color).toBe('rgb(0, 0, 0)')
  },
}
