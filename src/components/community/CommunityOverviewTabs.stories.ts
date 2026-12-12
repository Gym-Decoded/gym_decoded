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
  argTypes: { modelValue: { control: 'inline-radio', options: ['feed', 'friends', 'requests', 'achievements'] } },
  args: { modelValue: 'friends', requestCount: 2, 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunityOverviewTabs>

export default meta
type Story = StoryObj<typeof meta>

async function expectActive(tabs: HTMLElement[], activeTab: HTMLElement) {
  for (const tab of tabs) {
    const active = tab === activeTab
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
    const feed = canvas.getByRole('tab', { name: 'Feed' })
    const friends = canvas.getByRole('tab', { name: 'Přátelé' })
    const requests = canvas.getByRole('tab', { name: 'Žádosti · 2' })
    const achievements = canvas.getByRole('tab', { name: 'Medaile' })
    await expect(tabs).toEqual([feed, friends, requests, achievements])
    await expectActive(tabs, friends)
    await expect(friends.getBoundingClientRect().height).toBeGreaterThanOrEqual(44)
    await expect(getComputedStyle(friends).borderRadius).toBe('12px')
    await expect(requests.getBoundingClientRect().left - friends.getBoundingClientRect().right).toBe(4)

    await userEvent.click(feed)
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('feed')

    await userEvent.click(requests)
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('requests')

    await userEvent.click(achievements)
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
    await expectActive(canvas.getAllByRole('tab'), canvas.getByRole('tab', { name: 'Žádosti · 2' }))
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
    await userEvent.keyboard('{ArrowLeft}')
    await waitFor(() => expect(canvas.getByRole('tab', { name: 'Feed' })).toHaveFocus())
    await expect(canvas.getByTestId('tab')).toHaveTextContent('feed')
  },
}
