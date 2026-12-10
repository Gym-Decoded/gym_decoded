import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { computed, ref } from 'vue'
import LoggingMenu from './LoggingMenu.vue'
import type { MealType } from '../../lib/nutrition'

const meta = {
  title: 'Logging/LoggingMenu',
  component: LoggingMenu,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=53-736' },
  },
  args: {
    dayLabel: 'Dnes, 7. 11.',
    onClose: fn(),
    onPrevDay: fn(),
    onNextDay: fn(),
    onToday: fn(),
    onLogFood: fn(),
    onMealRequired: fn(),
    onScanBarcode: fn(),
    onVoiceLog: fn(),
    onScanFood: fn(),
    onLogWeight: fn(),
    onOpenSavedMeals: fn(),
    onStartWorkout: fn(),
    'onUpdate:meal': fn(),
  },
  decorators: [() => ({ template: '<div style="width: 393px"><story /></div>' })],
} satisfies Meta<typeof LoggingMenu>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: { meal: null },
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    await expect(canvas.getByRole('heading', { name: 'Co chceš zapsat?' })).toBeVisible()
    await expect(canvas.getByRole('button', { name: 'Dnes, 7. 11.' })).toBeVisible()
    await expect(canvas.getByText('Nejdřív vyber část dne.')).toBeVisible()
    const root = canvasElement.querySelector('.logging-menu') as HTMLElement
    await expect(getComputedStyle(root).backgroundColor).toBe('rgb(248, 249, 252)')
    await expect(getComputedStyle(root).borderTopLeftRadius).toBe('16px')

    const methodIcons: [string, string, string][] = [
      ['Zapsat jídlo', 'magnifying', 'rgb(1, 103, 238)'],
      ['Čárový kód', 'barcode', 'rgb(43, 187, 176)'],
      ['Hlasový zápis', 'voice', 'rgb(109, 12, 142)'],
      ['Skenovat jídlo', 'burger', 'rgb(255, 179, 62)'],
    ]
    for (const [name, icon, color] of methodIcons) {
      const button = canvas.getByRole('button', { name })
      const iconEl = button.querySelector(`[data-icon="${icon}"]`) as HTMLElement
      await expect(iconEl).toBeInTheDocument()
      await expect(getComputedStyle(iconEl.parentElement as HTMLElement).backgroundColor).toBe(color)
      await expect(getComputedStyle(iconEl).backgroundColor).toBe('rgb(255, 255, 255)')
    }
    const optionIcons: [string, string, string][] = [
      ['Moje jídla', 'star', 'rgb(255, 179, 62)'],
      ['Váha', 'scale', 'rgb(43, 187, 176)'],
    ]
    await expect(canvas.queryByRole('button', { name: 'Voda' })).toBeNull()
    await expect(canvas.queryByRole('button', { name: 'Cvičení' })).toBeNull()
    for (const [name, icon, color] of optionIcons) {
      const iconEl = canvas.getByRole('button', { name }).querySelector(`[data-icon="${icon}"]`) as HTMLElement
      await expect(getComputedStyle(iconEl).backgroundColor).toBe(color)
    }

    // Food logging requires a meal first.
    await userEvent.click(canvas.getByRole('button', { name: 'Zapsat jídlo' }))
    await expect(args.onMealRequired).toHaveBeenCalledOnce()
    await expect(args.onLogFood).not.toHaveBeenCalled()
    await expect(canvas.getByRole('button', { name: 'Snídaně' })).toHaveFocus()

    await userEvent.click(canvas.getByRole('button', { name: 'Zavřít' }))
    await expect(args.onClose).toHaveBeenCalledOnce()
  },
}

export const ActionEvents: Story = {
  args: { meal: 'lunch' },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('button', { name: 'Oběd' })).toHaveAttribute('aria-pressed', 'true')
    await expect(canvas.getByText('Část dne je vybraná.')).toBeVisible()

    await userEvent.click(canvas.getByRole('button', { name: 'Zapsat jídlo' }))
    await expect(args.onLogFood).toHaveBeenCalledWith('lunch')
    await userEvent.click(canvas.getByRole('button', { name: 'Čárový kód' }))
    await expect(args.onScanBarcode).toHaveBeenCalledWith('lunch')
    await userEvent.click(canvas.getByRole('button', { name: 'Hlasový zápis' }))
    await expect(args.onVoiceLog).toHaveBeenCalledWith('lunch')
    await userEvent.click(canvas.getByRole('button', { name: 'Skenovat jídlo' }))
    await expect(args.onScanFood).toHaveBeenCalledWith('lunch')
    const weight = canvas.getByRole('button', { name: 'Váha' })
    await expect(canvas.queryByRole('button', { name: 'Vytvořit vlastní potravinu' })).toBeNull()
    await userEvent.click(weight)
    await expect(args.onLogWeight).toHaveBeenCalledOnce()
    await expect(canvas.getByRole('heading', { name: 'Další možnosti' })).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Moje jídla' }))
    await expect(args.onOpenSavedMeals).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByRole('button', { name: 'Spustit silový trénink' }))
    await expect(args.onStartWorkout).toHaveBeenCalledOnce()

    await userEvent.click(canvas.getByRole('button', { name: 'Předchozí den' }))
    await expect(args.onPrevDay).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByRole('button', { name: 'Další den' }))
    await expect(args.onNextDay).toHaveBeenCalledOnce()
    await userEvent.click(canvas.getByRole('button', { name: 'Dnes, 7. 11.' }))
    await expect(args.onToday).toHaveBeenCalledOnce()
    await expect(args.onMealRequired).not.toHaveBeenCalled()
  },
}

const DAYS = ['Včera, 6. 11.', 'Dnes, 7. 11.', 'Zítra, 8. 11.']

export const PrototypeFlow: Story = {
  render: (args) => ({
    components: { LoggingMenu },
    setup() {
      const meal = ref<MealType | null>(null)
      const index = ref(1)
      return {
        args,
        meal,
        dayLabel: computed(() => DAYS[index.value]),
        prev: () => (index.value = Math.max(0, index.value - 1)),
        next: () => (index.value = Math.min(DAYS.length - 1, index.value + 1)),
        today: () => (index.value = 1),
      }
    },
    template: `
      <LoggingMenu
        v-bind="args"
        v-model:meal="meal"
        :day-label="dayLabel"
        @prev-day="prev"
        @next-day="next"
        @today="today"
      />
    `,
  }),
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Předchozí den' }))
    await expect(canvas.getByRole('button', { name: 'Včera, 6. 11.' })).toBeVisible()
    await userEvent.click(canvas.getByRole('button', { name: 'Včera, 6. 11.' }))
    await expect(canvas.getByRole('button', { name: 'Dnes, 7. 11.' })).toBeVisible()

    await userEvent.click(canvas.getByRole('button', { name: 'Zapsat jídlo' }))
    await expect(args.onMealRequired).toHaveBeenCalledOnce()

    const breakfast = canvas.getByRole('button', { name: 'Snídaně' })
    await userEvent.click(breakfast)
    await expect(breakfast).toHaveAttribute('aria-pressed', 'true')
    await expect(getComputedStyle(breakfast).backgroundColor).toBe('rgb(1, 103, 238)')
    await expect(args['onUpdate:meal']).toHaveBeenCalledWith('breakfast')

    await userEvent.click(canvas.getByRole('button', { name: 'Zapsat jídlo' }))
    await expect(args.onLogFood).toHaveBeenCalledWith('breakfast')
  },
}
