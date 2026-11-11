import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import LoginStreak from './LoginStreak.vue'

const meta = {
  title: 'Home/LoginStreak',
  component: LoginStreak,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=219-455' },
  },
  argTypes: {
    variant: { control: 'inline-radio', options: ['pill', 'stacked'] },
  },
  args: { days: 7 },
} satisfies Meta<typeof LoginStreak>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const label = canvas.getByText('7 dní')
    await expect(label).toHaveTextContent('Série přihlášení: 7 dní')
    await expect(getComputedStyle(label).color).toBe('rgb(28, 63, 109)')
    const root = canvasElement.querySelector<HTMLElement>('.login-streak')!
    await expect(getComputedStyle(root).backgroundColor).toBe('rgb(248, 249, 252)')
    const rect = root.getBoundingClientRect()
    await expect(rect.width).toBe(84)
    await expect(rect.height).toBe(36)
    const icon = root.querySelector<HTMLElement>('[data-icon="fire"]')!
    await expect(getComputedStyle(icon).backgroundColor).toBe('rgb(255, 179, 62)')
    await expect(icon.getBoundingClientRect().width).toBe(18)
  },
}

export const Pluralization: Story = {
  render: () => ({
    components: { LoginStreak },
    template: `
      <div style="display: flex; gap: 8px;">
        <LoginStreak :days="1" />
        <LoginStreak :days="3" />
        <LoginStreak :days="12" />
        <LoginStreak :days="0" />
      </div>`,
  }),
  play: async ({ canvas }) => {
    await expect(canvas.getByText('1 den')).toBeInTheDocument()
    await expect(canvas.getByText('3 dny')).toBeInTheDocument()
    await expect(canvas.getByText('12 dní')).toBeInTheDocument()
    await expect(canvas.getByText('0 dní')).toBeInTheDocument()
  },
}

export const CustomLabel: Story = {
  args: { label: '2 týdny' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('2 týdny')).toBeInTheDocument()
    await expect(canvas.queryByText('7 dní')).toBeNull()
  },
}

export const Stacked: Story = {
  args: { variant: 'stacked' },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('7 dní')).toBeInTheDocument()
    const root = canvasElement.querySelector<HTMLElement>('.login-streak')!
    await expect(getComputedStyle(root).flexDirection).toBe('column')
    await expect(getComputedStyle(root).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    await expect(root.querySelector<HTMLElement>('[data-icon="fire"]')!.getBoundingClientRect().width).toBe(24)
  },
}
