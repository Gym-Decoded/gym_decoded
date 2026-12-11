import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, waitFor } from 'storybook/test'
import { ref } from 'vue'
import CommunityAddMethodTabs from './CommunityAddMethodTabs.vue'

const meta = {
  title: 'Community/CommunityAddMethodTabs',
  component: CommunityAddMethodTabs,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1769' },
  },
  argTypes: { modelValue: { control: 'inline-radio', options: ['search', 'qr'] } },
  args: { modelValue: 'search', 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 361px"><story /></div>' })],
} satisfies Meta<typeof CommunityAddMethodTabs>

export default meta
type Story = StoryObj<typeof meta>

const ACTIVE_BG = 'rgb(255, 255, 255)'
const INACTIVE_BG = 'rgba(0, 0, 0, 0)'

async function expectActive(tabs: HTMLElement[], activeIndex: number) {
  for (const [i, tab] of tabs.entries()) {
    const active = i === activeIndex
    await expect(tab).toHaveAttribute('aria-selected', String(active))
    await expect(tab).toHaveAttribute('tabindex', active ? '0' : '-1')
    await expect(getComputedStyle(tab).backgroundColor).toBe(active ? ACTIVE_BG : INACTIVE_BG)
    await expect(getComputedStyle(tab).color).toBe(active ? 'rgb(20, 84, 169)' : 'rgb(89, 101, 122)')
  }
}

/** Aktivní=Vyhledat */
export const Search: Story = {
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1770' },
  },
  play: async ({ canvas, userEvent, args }) => {
    const tablist = canvas.getByRole('tablist', { name: 'Způsob přidání přítele' })
    await expect(getComputedStyle(tablist).backgroundColor).toBe('rgb(237, 240, 247)')
    await expect(getComputedStyle(tablist).borderRadius).toBe('16px')
    const tabs = canvas.getAllByRole('tab')
    await expect(tabs.map((t) => t.textContent?.trim())).toEqual(['Vyhledat', 'QR kód'])
    await expectActive(tabs, 0)
    await expect(tabs[0]!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44)
    await expect(tabs[0]!.getBoundingClientRect().width).toBe(tabs[1]!.getBoundingClientRect().width)
    await expect(tabs[1]!.getBoundingClientRect().left - tabs[0]!.getBoundingClientRect().right).toBe(4)

    await userEvent.click(tabs[1]!)
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith('qr')
  },
}

/** Aktivní=QR */
export const Qr: Story = {
  args: { modelValue: 'qr' },
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=396-1775' },
  },
  play: async ({ canvas }) => {
    await expectActive(canvas.getAllByRole('tab'), 1)
  },
}

export const KeyboardNavigation: Story = {
  render: (args) => ({
    components: { CommunityAddMethodTabs },
    setup() {
      const method = ref(args.modelValue)
      return { args, method }
    },
    template: '<CommunityAddMethodTabs v-bind="args" v-model="method" /><p data-testid="method">{{ method }}</p>',
  }),
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab()
    const search = canvas.getByRole('tab', { name: 'Vyhledat' })
    await expect(search).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    const qr = canvas.getByRole('tab', { name: 'QR kód' })
    await waitFor(() => expect(qr).toHaveFocus())
    await expect(qr).toHaveAttribute('aria-selected', 'true')
    await expect(canvas.getByTestId('method')).toHaveTextContent('qr')
    await userEvent.keyboard('{ArrowRight}')
    await waitFor(() => expect(search).toHaveFocus())
    await expect(canvas.getByTestId('method')).toHaveTextContent('search')
    await userEvent.keyboard('{End}')
    await expect(canvas.getByTestId('method')).toHaveTextContent('qr')
    await userEvent.keyboard('{Home}')
    await expect(canvas.getByTestId('method')).toHaveTextContent('search')
  },
}
