import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect } from 'storybook/test'
import HomeLoginDay from './HomeLoginDay.vue'

const meta = {
  title: 'Home/HomeLoginDay',
  component: HomeLoginDay,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=224-458' },
  },
  args: { label: 'Po', loggedIn: true, today: false },
} satisfies Meta<typeof HomeLoginDay>

export default meta
type Story = StoryObj<typeof meta>

const status = (root: HTMLElement) => root.querySelector<HTMLElement>('.home-login-day__status')!

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const label = canvas.getByText('Po')
    await expect(getComputedStyle(label).color).toBe('rgb(89, 101, 122)')
    await expect(canvas.getByText('přihlášeno')).toBeInTheDocument()
    const root = canvasElement.querySelector<HTMLElement>('.home-login-day')!
    await expect(root).not.toHaveAttribute('aria-current')
    await expect(root.getBoundingClientRect().height).toBe(66)
    await expect(getComputedStyle(status(root)).backgroundColor).toBe('rgb(1, 103, 238)')
    const check = root.querySelector<HTMLElement>('[data-icon="check-sm"]')!
    await expect(getComputedStyle(check).backgroundColor).toBe('rgb(255, 255, 255)')
  },
}

export const Today: Story = {
  args: { label: 'Ne', today: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('Ne')).toBeInTheDocument()
    const root = canvasElement.querySelector<HTMLElement>('.home-login-day')!
    await expect(root).toHaveAttribute('aria-current', 'date')
    await expect(getComputedStyle(status(root)).backgroundColor).toBe('rgb(1, 103, 238)')
    const check = root.querySelector<HTMLElement>('[data-icon="check-sm"]')!
    await expect(getComputedStyle(check).backgroundColor).toBe('rgb(255, 255, 255)')
  },
}

export const NotLoggedIn: Story = {
  args: { label: 'St', loggedIn: false },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('bez přihlášení')).toBeInTheDocument()
    const root = canvasElement.querySelector<HTMLElement>('.home-login-day')!
    await expect(root.querySelector('[data-icon="check-sm"]')).toBeNull()
    await expect(getComputedStyle(status(root)).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    await expect(getComputedStyle(status(root)).borderTopColor).toBe('rgb(200, 207, 223)')
  },
}
