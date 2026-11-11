import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn, waitFor } from 'storybook/test'
import { ref } from 'vue'
import CommunitySharingSwitch from './CommunitySharingSwitch.vue'

const meta = {
  title: 'Community/CommunitySharingSwitch',
  component: CommunitySharingSwitch,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=230-520' },
  },
  args: { modelValue: true, 'onUpdate:modelValue': fn() },
} satisfies Meta<typeof CommunitySharingSwitch>

export default meta
type Story = StoryObj<typeof meta>

const PRIMARY = 'rgb(1, 103, 238)'
const OFF = 'rgb(237, 240, 247)'

export const On: Story = {
  args: { modelValue: true },
  play: async ({ canvas, userEvent, args }) => {
    const toggle = canvas.getByRole('switch', { name: 'Sdílet s přáteli' })
    await expect(toggle).toHaveAttribute('aria-checked', 'true')
    await expect(getComputedStyle(toggle).backgroundColor).toBe(PRIMARY)
    const rect = toggle.getBoundingClientRect()
    await expect(rect.width).toBe(44)
    await expect(rect.height).toBe(26)
    const knob = toggle.querySelector<HTMLElement>('.community-sharing-switch__knob')!
    await expect(knob.getBoundingClientRect().left - rect.left).toBe(21)
    await userEvent.click(toggle)
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith(false)
  },
}

export const Off: Story = {
  args: { modelValue: false },
  play: async ({ canvas, userEvent, args }) => {
    const toggle = canvas.getByRole('switch')
    await expect(toggle).toHaveAttribute('aria-checked', 'false')
    await expect(getComputedStyle(toggle).backgroundColor).toBe(OFF)
    const knob = toggle.querySelector<HTMLElement>('.community-sharing-switch__knob')!
    await expect(knob.getBoundingClientRect().left - toggle.getBoundingClientRect().left).toBe(3)
    await userEvent.click(toggle)
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith(true)
  },
}

export const Toggle: Story = {
  render: (args) => ({
    components: { CommunitySharingSwitch },
    setup: () => {
      const sharing = ref(true)
      return { args, sharing }
    },
    template: `
      <div style="display: flex; align-items: center; gap: 12px;">
        <CommunitySharingSwitch v-bind="args" v-model="sharing" />
        <span data-testid="state">{{ sharing ? 'Sdílení zapnuto' : 'Sdílení vypnuto' }}</span>
      </div>`,
  }),
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole('switch', { name: 'Sdílet s přáteli' })
    await userEvent.click(toggle)
    await expect(toggle).toHaveAttribute('aria-checked', 'false')
    await expect(canvas.getByTestId('state')).toHaveTextContent('Sdílení vypnuto')
    await waitFor(() => expect(getComputedStyle(toggle).backgroundColor).toBe(OFF))

    await userEvent.keyboard(' ')
    await expect(toggle).toHaveAttribute('aria-checked', 'true')
    await expect(canvas.getByTestId('state')).toHaveTextContent('Sdílení zapnuto')
    await waitFor(() => expect(getComputedStyle(toggle).backgroundColor).toBe(PRIMARY))
  },
}

export const Disabled: Story = {
  args: { disabled: true },
  play: async ({ canvas, args }) => {
    const toggle = canvas.getByRole('switch')
    await expect(toggle).toBeDisabled()
    toggle.click()
    await expect(args['onUpdate:modelValue']).not.toHaveBeenCalled()
    await expect(toggle).toHaveAttribute('aria-checked', 'true')
  },
}
