import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, waitFor } from 'storybook/test'
import { ref } from 'vue'
import CommunityRequestSwitcher from './CommunityRequestSwitcher.vue'

const meta = {
  title: 'Community/CommunityRequestSwitcher',
  component: CommunityRequestSwitcher,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=361-6' },
  },
  globals: { backgrounds: { value: 'surface' } },
  argTypes: {
    modelValue: { control: 'inline-radio', options: ['received', 'sent'] },
  },
  args: {
    modelValue: 'received',
    open: false,
    receivedCount: 2,
    sentCount: 1,
    'onUpdate:modelValue': fn(),
    'onUpdate:open': fn(),
  },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunityRequestSwitcher>

export default meta
type Story = StoryObj<typeof meta>

/** The expanded state drawn in Figma. */
export const Open: Story = {
  args: { open: true },
  play: async ({ canvas, canvasElement }) => {
    const trigger = canvas.getByRole('button', { name: /Typ žádostí/ })
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await expect(trigger).toHaveAttribute('aria-haspopup', 'listbox')
    await expect(trigger.getBoundingClientRect().height).toBe(52)
    await expect(getComputedStyle(canvas.getByText('Typ žádostí')).color).toBe('rgb(25, 74, 138)')
    await expect(trigger).toHaveTextContent('Přijaté')
    await expect(trigger.querySelector('.community-notification-badge')).toHaveTextContent('2')

    const listbox = canvas.getByRole('listbox', { name: 'Typ žádostí' })
    await expect(trigger).toHaveAttribute('aria-controls', listbox.id)
    const options = canvas.getAllByRole('option')
    await expect(options.map((o) => o.querySelector('.community-request-option__label')?.textContent)).toEqual([
      'Přijaté',
      'Odeslané',
    ])
    await expect(options.map((o) => o.querySelector('.community-notification-badge')?.textContent?.trim())).toEqual([
      '2',
      '1',
    ])
    await expect(options[0]).toHaveAttribute('aria-selected', 'true')
    await expect(options[1]).toHaveAttribute('aria-selected', 'false')

    const root = canvasElement.querySelector<HTMLElement>('.community-request-switcher')!
    await expect(root.getBoundingClientRect().height).toBe(52 + 44 * 2)
    await expect(getComputedStyle(root).borderRadius).toBe('8px')
  },
}

export const Closed: Story = {
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: /Typ žádostí/ })
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(canvas.queryByRole('listbox')).toBeNull()
    await userEvent.click(trigger)
    await expect(args['onUpdate:open']).toHaveBeenCalledWith(true)
  },
}

export const SentSelected: Story = {
  args: { modelValue: 'sent' },
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole('button', { name: /Typ žádostí/ })
    await expect(trigger).toHaveTextContent('Odeslané')
    await expect(trigger.querySelector('.community-notification-badge')).toHaveTextContent('1')
  },
}

export const ChooseWithKeyboard: Story = {
  render: (args) => ({
    components: { CommunityRequestSwitcher },
    setup() {
      const type = ref(args.modelValue)
      const open = ref(false)
      return { args, type, open }
    },
    template: `
      <CommunityRequestSwitcher v-bind="args" v-model="type" v-model:open="open" />
      <p data-testid="type">{{ type }}</p>`,
  }),
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole('button', { name: /Typ žádostí/ })
    trigger.focus()
    await userEvent.keyboard('{ArrowDown}')
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const [received, sent] = canvas.getAllByRole('option')
    await waitFor(() => expect(received).toHaveFocus())

    await userEvent.keyboard('{ArrowDown}')
    await expect(sent).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    await expect(canvas.getByTestId('type')).toHaveTextContent('sent')
    await expect(args['onUpdate:modelValue']).toHaveBeenLastCalledWith('sent')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toHaveFocus()
    await expect(trigger).toHaveTextContent('Odeslané')

    await userEvent.click(trigger)
    await waitFor(() => expect(canvas.getByRole('option', { name: /Odeslané/ })).toHaveFocus())
    await userEvent.keyboard('{Escape}')
    await expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await expect(trigger).toHaveFocus()
    await expect(canvas.getByTestId('type')).toHaveTextContent('sent')

    await userEvent.click(trigger)
    await userEvent.click(canvas.getByRole('option', { name: /Přijaté/ }))
    await expect(canvas.getByTestId('type')).toHaveTextContent('received')
    await expect(canvas.queryByRole('listbox')).toBeNull()
  },
}
