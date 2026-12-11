import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, waitFor } from 'storybook/test'
import { ref } from 'vue'
import CommunityOverviewTabs from './CommunityOverviewTabs.vue'

const meta = {
  title: 'Community/CommunityOverviewTabs',
  component: CommunityOverviewTabs,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=399-1804' },
  },
  argTypes: { modelValue: { control: 'inline-radio', options: ['friends', 'requests', 'achievements'] } },
  args: { modelValue: 'friends', requestCount: 2, 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunityOverviewTabs>

export default meta
type Story = StoryObj<typeof meta>

async function expectActive(tabs: HTMLElement[], activeIndex: number) {
  for (const [i, tab] of tabs.entries()) {
    const active = i === activeIndex
    await expect(tab).toHaveAttribute('aria-selected', String(active))
    await expect(getComputedStyle(tab).backgroundColor).toBe(active ? 'rgb(255, 255, 255)' : 'rgba(0, 0, 0, 0)')
    await expect(getComputedStyle(tab).color).toBe(active ? 'rgb(20, 84, 169)' : 'rgb(89, 101, 122)')
  }
}

/** Aktivní=Přátelé */
export const Friends: Story = {
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=399-1805' },
  },
  play: async ({ canvas, userEvent, args }) => {
    const tablist = canvas.getByRole('tablist', { name: 'Community' })
    await expect(getComputedStyle(tablist).backgroundColor).toBe('rgb(237, 240, 247)')
    await expect(getComputedStyle(tablist).borderRadius).toBe('16px')
    const tabs = canvas.getAllByRole('tab')
    await expect(tabs.map((t) => t.textContent?.trim())).toEqual(['Přátelé', 'Žádosti · 2', 'Medaile'])
    await expectActive(tabs, 0)
    await expect(tabs[0]!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44)
    await expect(getComputedStyle(tabs[0]!).borderRadius).toBe('12px')
    await expect(tabs[1]!.getBoundingClientRect().left - tabs[0]!.getBoundingClientRect().right).toBe(4)

    await userEvent.click(tabs[1]!)
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('requests')

    await userEvent.click(tabs[2]!)
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('achievements')
  },
}

/** Aktivní=Žádosti */
export const Requests: Story = {
  args: { modelValue: 'requests' },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=399-1810' },
  },
  play: async ({ canvas }) => {
    await expectActive(canvas.getAllByRole('tab'), 1)
  },
}

export const WithoutCount: Story = {
  args: { requestCount: null },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('tab', { name: 'Žádosti' })).toBeInTheDocument()
  },
}

export const KeyboardNavigation: Story = {
  render: (args) => ({
    components: { CommunityOverviewTabs },
    setup() {
      const tab = ref(args.modelValue)
      return { args, tab }
    },
    template: '<CommunityOverviewTabs v-bind="args" v-model="tab" /><p data-testid="tab">{{ tab }}</p>',
  }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab()
    await expect(canvas.getByRole('tab', { name: 'Přátelé' })).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => expect(canvas.getByRole('tab', { name: 'Žádosti · 2' })).toHaveFocus())
    await expect(canvas.getByTestId('tab')).toHaveTextContent('requests')
    await userEvent.keyboard('{ArrowLeft}')
    await waitFor(() => expect(canvas.getByRole('tab', { name: 'Přátelé' })).toHaveFocus())
    await expect(canvas.getByTestId('tab')).toHaveTextContent('friends')
  },
}
