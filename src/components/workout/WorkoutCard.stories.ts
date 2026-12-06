import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import { expect, fn } from 'storybook/test'
import WorkoutCard from './WorkoutCard.vue'

const meta = {
  title: 'Workout/WorkoutCard',
  component: WorkoutCard,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=67-1037' },
  },
  args: {
    title: 'Celé tělo A',
    meta: '3 cviky · pauzy podle nastavení',
    workoutType: 'Síla',
    favorite: true,
    recoveryDays: 3,
    durationEstimate: '65 min',
    calorieEstimate: '~460 kcal',
    recovery: 'Třídenní odpočet · ještě 2 dny',
    onOpen: fn(),
    onOverview: fn(),
    onEdit: fn(),
    onRename: fn(),
    onDelete: fn(),
  },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof WorkoutCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const card = canvasElement.querySelector<HTMLElement>('.workout-card')!
    const desktop = window.matchMedia('(min-width: 1024px)').matches
    await expect(getComputedStyle(card).backgroundColor).toBe(desktop ? 'rgb(248, 249, 252)' : 'rgb(255, 255, 255)')
    await expect(canvas.getByText('3 cviky · pauzy podle nastavení')).toBeInTheDocument()

    const badge = canvas.getByText('Třídenní odpočet · ještě 2 dny')
    await expect(getComputedStyle(badge).backgroundColor).toBe('rgb(189, 217, 255)')
    await expect(getComputedStyle(badge).color).toBe('rgb(25, 74, 138)')

    const favorite = canvas.getByRole('button', { name: 'Oblíbený trénink' })
    await expect(favorite).toHaveAttribute('aria-pressed', 'true')
    await expect(favorite.querySelector('[data-icon="star"]')).toBeInTheDocument()
    await expect(getComputedStyle(favorite).color).toBe('rgb(255, 179, 62)')
    await expect(favorite.getBoundingClientRect().width).toBe(44)

    await userEvent.click(canvas.getByRole('button', { name: /^Celé tělo A/ }))
    await expect(args.onOpen).toHaveBeenCalledOnce()
  },
}

export const NotFavorite: Story = {
  args: { favorite: false },
  play: async ({ canvas }) => {
    const favorite = canvas.getByRole('button', { name: 'Oblíbený trénink' })
    await expect(favorite).toHaveAttribute('aria-pressed', 'false')
    await expect(favorite.querySelector('[data-icon="star-inactive"]')).toBeInTheDocument()
    await expect(getComputedStyle(favorite).color).toBe('rgb(0, 0, 0)')
  },
}

export const ToggleFavorite: Story = {
  args: { 'onUpdate:favorite': fn() },
  render: (args) => ({
    components: { WorkoutCard },
    setup: () => ({ args, favorite: ref(true) }),
    template: '<WorkoutCard v-bind="args" v-model:favorite="favorite" />',
  }),
  play: async ({ canvas, userEvent, args }) => {
    const favorite = canvas.getByRole('button', { name: 'Oblíbený trénink' })
    await userEvent.click(favorite)
    await expect(args['onUpdate:favorite']).toHaveBeenLastCalledWith(false)
    await expect(favorite).toHaveAttribute('aria-pressed', 'false')

    favorite.focus()
    await userEvent.keyboard('{Enter}')
    await expect(args['onUpdate:favorite']).toHaveBeenLastCalledWith(true)
    await expect(favorite).toHaveAttribute('aria-pressed', 'true')
  },
}

export const KeyboardOpen: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.tab()
    await userEvent.tab()
    await expect(canvas.getByRole('button', { name: /^Celé tělo A/ })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(args.onOpen).toHaveBeenCalledOnce()
  },
}

export const CardActions: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: 'Další možnosti tréninku Celé tělo A' })
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(trigger)
    const dialog = canvas.getByRole('dialog', { name: 'Možnosti tréninku Celé tělo A' })
    await expect(dialog).toBeVisible()
    // The popup is anchored at the ellipsis: right edges align, it sits just below the trigger.
    const anchor = trigger.getBoundingClientRect()
    const rect = dialog.getBoundingClientRect()
    await expect(Math.abs(rect.right - anchor.right)).toBeLessThanOrEqual(1)
    await expect(rect.top).toBe(anchor.bottom + 8)
    await userEvent.click(canvas.getByRole('button', { name: 'Otevřít přehled' }))
    await expect(args.onOverview).toHaveBeenCalledOnce()
    await expect(dialog).not.toBeVisible()
    await expect(trigger).toHaveFocus()

    await userEvent.click(trigger)
    await userEvent.click(canvas.getByRole('button', { name: 'Upravit sestavu' }))
    await expect(args.onEdit).toHaveBeenCalledOnce()

    await userEvent.click(trigger)
    await userEvent.click(canvas.getByRole('button', { name: 'Přejmenovat' }))
    await expect(args.onRename).toHaveBeenCalledOnce()

    await userEvent.click(trigger)
    await userEvent.click(canvas.getByRole('button', { name: 'Smazat' }))
    await expect(args.onDelete).toHaveBeenCalledOnce()

    await userEvent.click(trigger)
    await userEvent.keyboard('{Escape}')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(args.onOpen).not.toHaveBeenCalled()
  },
}

export const WithoutEstimates: Story = {
  args: { showEstimates: false },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Síla')).toBeVisible()
    await expect(canvas.queryByText(/65 min/i)).not.toBeInTheDocument()
  },
}

export const RecoveryExpired: Story = {
  args: { hoursSinceCompletion: 72 },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText('Třídenní odpočet · ještě 2 dny')).toBeNull()
    await expect(canvas.getByText('Celé tělo A')).toBeInTheDocument()
  },
}

export const WithinRecoveryWindow: Story = {
  args: { hoursSinceCompletion: 47, recovery: 'Třídenní odpočet · ještě 1 den' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Třídenní odpočet · ještě 1 den')).toBeVisible()
  },
}

export const RecoveryResting: Story = {
  args: { recovery: 'Zbývají 2 dny', recoveryStatus: 'resting' },
  play: async ({ canvas }) => {
    const badge = canvas.getByText('Zbývají 2 dny')
    await expect(getComputedStyle(badge).backgroundColor).toBe('rgb(252, 227, 227)')
    await expect(getComputedStyle(badge).color).toBe('rgb(139, 48, 57)')
  },
}

export const RecoveryAlmost: Story = {
  args: { recovery: 'Zbývá 1 den', recoveryStatus: 'almost' },
  play: async ({ canvas }) => {
    const badge = canvas.getByText('Zbývá 1 den')
    await expect(getComputedStyle(badge).backgroundColor).toBe('rgb(255, 240, 188)')
    await expect(getComputedStyle(badge).color).toBe('rgb(105, 76, 4)')
  },
}

export const RecoveryReady: Story = {
  args: { recovery: 'Připraveno', recoveryStatus: 'ready' },
  play: async ({ canvas }) => {
    const badge = canvas.getByText('Připraveno')
    await expect(getComputedStyle(badge).backgroundColor).toBe('rgb(223, 243, 230)')
    await expect(getComputedStyle(badge).color).toBe('rgb(23, 100, 59)')
  },
}

/** The hide window follows the configured countdown length ("Délka odpočtu"). */
export const CustomRecoveryLength: Story = {
  args: { recoveryDays: 5, hoursSinceCompletion: 100, recovery: 'Zbývá 1 den', recoveryStatus: 'almost' },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Zbývá 1 den')).toBeVisible()
  },
}

export const ShortRecoveryExpired: Story = {
  args: { recoveryDays: 2, hoursSinceCompletion: 50 },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText('Třídenní odpočet · ještě 2 dny')).toBeNull()
  },
}
