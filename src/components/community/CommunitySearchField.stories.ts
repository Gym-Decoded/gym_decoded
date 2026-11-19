import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref } from 'vue'
import CommunitySearchField from './CommunitySearchField.vue'

const meta = {
  title: 'Community/CommunitySearchField',
  component: CommunitySearchField,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=388-1767' },
  },
  globals: { backgrounds: { value: 'surface' } },
  args: { modelValue: '', 'onUpdate:modelValue': fn(), onSearch: fn(), onClear: fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunitySearchField>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {
  play: async ({ canvas, canvasElement }) => {
    const input = canvas.getByRole('searchbox', { name: 'Hledat přítele' })
    await expect(input).toHaveAttribute('placeholder', 'Jméno nebo @uživatelské_jméno')
    await expect(getComputedStyle(input).fontSize).toBe('14px')
    await expect(canvas.queryByRole('button', { name: 'Smazat dotaz' })).toBeNull()

    const field = canvasElement.querySelector<HTMLElement>('.community-search-field')!
    const style = getComputedStyle(field)
    await expect(style.backgroundColor).toBe('rgb(255, 255, 255)')
    await expect(style.borderColor).toBe('rgb(224, 229, 240)')
    await expect(style.borderRadius).toBe('16px')
    await expect(field.getBoundingClientRect().height).toBe(48)
    const icon = field.querySelector<HTMLElement>('[data-icon="search-20"]')!
    await expect(icon.getBoundingClientRect().left - field.getBoundingClientRect().left).toBe(15)
    await expect(getComputedStyle(icon).backgroundColor).toBe('rgb(28, 63, 109)')
  },
}

/** Zobrazit smazání=true */
export const Filled: Story = {
  args: { modelValue: 'nela' },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('searchbox')).toHaveValue('nela')
    const clear = canvas.getByRole('button', { name: 'Smazat dotaz' })
    const field = canvasElement.querySelector<HTMLElement>('.community-search-field')!
    await expect(field.getBoundingClientRect().right - clear.getBoundingClientRect().right).toBe(3)
  },
}

export const TypeSearchAndClear: Story = {
  render: (args) => ({
    components: { CommunitySearchField },
    setup() {
      const query = ref('')
      return { args, query }
    },
    template: '<CommunitySearchField v-bind="args" v-model="query" /><p data-testid="query">[{{ query }}]</p>',
  }),
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByRole('searchbox')
    await userEvent.type(input, '@nela')
    await expect(canvas.getByTestId('query')).toHaveTextContent('[@nela]')
    await userEvent.keyboard('{Enter}')
    await expect(args.onSearch).toHaveBeenCalledWith('@nela')

    await userEvent.click(canvas.getByRole('button', { name: 'Smazat dotaz' }))
    await expect(canvas.getByTestId('query')).toHaveTextContent('[]')
    await expect(args.onClear).toHaveBeenCalledOnce()
    await expect(input).toHaveFocus()
    await expect(canvas.queryByRole('button', { name: 'Smazat dotaz' })).toBeNull()
  },
}
