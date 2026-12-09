import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import ActivitySection from './ActivitySection.vue'

const meta = {
  title: 'Nutrition/ActivitySection',
  component: ActivitySection,
  tags: ['autodocs'],
  args: { onAdd: fn(), onOpen: fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof ActivitySection>

export default meta
type Story = StoryObj<typeof meta>

export const WithActivities: Story = {
  args: {
    items: [
      { id: 's1', name: 'Push den', detail: '52 min', kcal: 310 },
      { id: 's2', name: 'Nohy', detail: '20 min', kcal: null, badge: 'Ukončeno předčasně' },
    ],
  },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole('heading', { name: 'Pohybová aktivita' })).toBeInTheDocument()
    await expect(canvas.getByText('310 kcal', { selector: '.activity-section__total' })).toBeInTheDocument()
    await expect(canvas.getByText('Ukončeno předčasně')).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: /^Push den/ }))
    await expect(args.onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 's1' }))
    const add = canvas.getByRole('button', { name: '+ Přidat trénink' })
    await expect(getComputedStyle(add).backgroundColor).toBe('rgb(230, 240, 255)')
    await userEvent.click(add)
    await expect(args.onAdd).toHaveBeenCalledOnce()
  },
}

export const Empty: Story = {
  args: { items: [] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Zatím žádný trénink.')).toBeInTheDocument()
    await expect(canvas.getByText('0 kcal')).toBeInTheDocument()
  },
}
