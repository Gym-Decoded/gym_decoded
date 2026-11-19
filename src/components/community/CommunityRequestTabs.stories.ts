import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, waitFor } from 'storybook/test'
import { ref } from 'vue'
import CommunityRequestTabs from './CommunityRequestTabs.vue'

const meta = {
  title: 'Community/CommunityRequestTabs',
  component: CommunityRequestTabs,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=399-1815' },
  },
  argTypes: { modelValue: { control: 'inline-radio', options: ['received', 'sent'] } },
  args: { modelValue: 'received', 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunityRequestTabs>

export default meta
type Story = StoryObj<typeof meta>

async function expectActive(tabs: HTMLElement[], activeIndex: number) {
  for (const [i, tab] of tabs.entries()) {
    const active = i === activeIndex
    await expect(tab).toHaveAttribute('aria-selected', String(active))
    await expect(tab).toHaveAttribute('tabindex', active ? '0' : '-1')
    await expect(getComputedStyle(tab).backgroundColor).toBe(active ? 'rgb(1, 103, 238)' : 'rgb(255, 255, 255)')
  }
}

/** Aktivní=Přijaté */
export const Received: Story = {
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=399-1816' },
  },
  play: async ({ canvas, userEvent, args }) => {
    const tablist = canvas.getByRole('tablist', { name: 'Žádosti o přátelství' })
    await expect(tablist.getBoundingClientRect().height).toBe(44)
    const tabs = canvas.getAllByRole('tab')
    await expect(tabs.map((t) => t.textContent?.trim())).toEqual(['Přijaté · 2', 'Odeslané · 1'])
    await expectActive(tabs, 0)
    await userEvent.click(tabs[1]!)
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('sent')
  },
}

/** Aktivní=Odeslané */
export const Sent: Story = {
  args: { modelValue: 'sent' },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=399-1821' },
  },
  play: async ({ canvas }) => {
    await expectActive(canvas.getAllByRole('tab'), 1)
  },
}

export const KeyboardNavigation: Story = {
  render: (args) => ({
    components: { CommunityRequestTabs },
    setup() {
      const type = ref(args.modelValue)
      return { args, type }
    },
    template: '<CommunityRequestTabs v-bind="args" v-model="type" /><p data-testid="type">{{ type }}</p>',
  }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab()
    await userEvent.keyboard('{End}')
    await waitFor(() => expect(canvas.getByRole('tab', { name: 'Odeslané · 1' })).toHaveFocus())
    await expect(canvas.getByTestId('type')).toHaveTextContent('sent')
    await userEvent.keyboard('{ArrowDown}')
    await waitFor(() => expect(canvas.getByRole('tab', { name: 'Přijaté · 2' })).toHaveFocus())
    await expect(canvas.getByTestId('type')).toHaveTextContent('received')
  },
}
