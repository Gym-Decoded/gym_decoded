import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import HomeHeader from './HomeHeader.vue'

const meta = {
  title: 'Home/HomeHeader',
  component: HomeHeader,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=224-447' },
  },
  args: { onPickDay: fn(), onQuickLog: fn(), onOpenAccount: fn() },
  decorators: [
    () => ({ template: '<div style="width: 361px; padding: 8px 0; background: var(--color-neutral-100)"><story /></div>' }),
  ],
} satisfies Meta<typeof HomeHeader>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement }) => {
    const heading = canvas.getByRole('heading', { level: 1, name: 'Dnes' })
    await expect(getComputedStyle(heading).color).toBe('rgb(28, 63, 109)')
    await expect(getComputedStyle(heading).fontSize).toBe('32px')

    const days = canvas.getByRole('list', { name: 'Přihlášení v tomto týdnu' })
    await expect(days.querySelectorAll('li')).toHaveLength(7)
    for (const label of ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne']) {
      await expect(canvas.getByText(label)).toBeInTheDocument()
    }
    const today = canvasElement.querySelector<HTMLElement>('[aria-current="date"]')!
    await expect(today).toHaveTextContent('Ne')

    await expect(canvas.getByText('7 dní')).toBeInTheDocument()
    const divider = canvasElement.querySelector<HTMLElement>('.home-header__divider')!
    await expect(getComputedStyle(divider).backgroundColor).toBe('rgb(237, 240, 247)')
    await expect(divider.getBoundingClientRect().height).toBe(32)
    const quickLog = canvas.getByRole('button', { name: 'Zapsat' })
    await expect(quickLog).toHaveTextContent('+ Zapsat')
    await expect(getComputedStyle(quickLog).backgroundColor).toBe('rgb(189, 217, 255)')
    await expect(getComputedStyle(quickLog).color).toBe('rgb(25, 74, 138)')
    await expect(quickLog.getBoundingClientRect().width).toBe(108)
    await expect(quickLog.getBoundingClientRect().height).toBe(44)
    const account = canvas.getByRole('button', { name: 'Účet' })
    await expect(getComputedStyle(account).backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(account.querySelector('[data-icon="user-inactive"]')).toBeInTheDocument()
  },
}

export const Actions: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Dnes' }))
    await expect(args.onPickDay).toHaveBeenCalledOnce()
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Zapsat' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onQuickLog).toHaveBeenCalledOnce()
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: 'Účet' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onOpenAccount).toHaveBeenCalledOnce()
  },
}

export const PartialWeek: Story = {
  args: {
    title: 'Středa',
    streakDays: 2,
    week: [
      { label: 'Po', loggedIn: false },
      { label: 'Út', loggedIn: true },
      { label: 'St', loggedIn: true, today: true },
      { label: 'Čt', loggedIn: false },
      { label: 'Pá', loggedIn: false },
      { label: 'So', loggedIn: false },
      { label: 'Ne', loggedIn: false },
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('heading', { name: 'Středa' })).toBeInTheDocument()
    await expect(canvas.getByText('2 dny')).toBeInTheDocument()
    await expect(canvas.getAllByText('přihlášeno')).toHaveLength(2)
    await expect(canvas.getAllByText('bez přihlášení')).toHaveLength(5)
    await expect(canvasElement.querySelector('[aria-current="date"]')).toHaveTextContent('St')
  },
}
