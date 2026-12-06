import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { useTemplateRef } from 'vue'
import AppActionMenu, { type ActionMenuItem } from './AppActionMenu.vue'

type MenuArgs = {
  label: string
  title: string
  items: readonly ActionMenuItem[]
  onSelect: (id: string) => void
  onClose: () => void
}

const ITEMS = [
  { id: 'overview', label: 'Otevřít přehled' },
  { id: 'rename', label: 'Přejmenovat' },
  { id: 'delete', label: 'Smazat', danger: true },
]

const meta = {
  title: 'App/AppActionMenu',
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=444-1864' },
  },
  args: { label: 'Možnosti tréninku Celé tělo A', title: 'Celé tělo A', items: ITEMS, onSelect: fn(), onClose: fn() },
  render: (args) => ({
    components: { AppActionMenu },
    setup() {
      const menu = useTemplateRef<{ show: (anchor: HTMLElement) => Promise<void> }>('menu')
      return { args, menu }
    },
    template: `
      <div style="display: flex; justify-content: flex-end; width: 361px">
        <button type="button" @click="menu?.show($event.currentTarget)">Další možnosti</button>
        <AppActionMenu ref="menu" v-bind="args" />
      </div>
    `,
  }),
} satisfies Meta<MenuArgs>

export default meta
type Story = StoryObj<MenuArgs>

export const Default: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: 'Další možnosti' })
    await userEvent.click(trigger)
    const dialog = canvas.getByRole('dialog', { name: 'Možnosti tréninku Celé tělo A' })
    await expect(dialog).toBeVisible()
    await expect(canvas.getByRole('heading', { name: 'Celé tělo A' })).toBeVisible()
    await expect(getComputedStyle(canvas.getByRole('button', { name: 'Smazat' })).backgroundColor).toBe('rgb(191, 32, 46)')

    await userEvent.click(canvas.getByRole('button', { name: 'Přejmenovat' }))
    await expect(args.onSelect).toHaveBeenCalledWith('rename')
    await expect(dialog).not.toBeVisible()
    await expect(trigger).toHaveFocus()

    await userEvent.click(trigger)
    await userEvent.keyboard('{Escape}')
    await expect(dialog).not.toBeVisible()
    await expect(args.onClose).toHaveBeenCalledTimes(2)
  },
}
