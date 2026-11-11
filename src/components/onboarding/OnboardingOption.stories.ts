import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { expect, fn } from 'storybook/test'
import { ref } from 'vue'
import OnboardingOption from './OnboardingOption.vue'

const meta = {
  title: 'Onboarding/OnboardingOption',
  component: OnboardingOption,
  tags: ['autodocs'],
  parameters: {
    design: { type: 'figma', url: 'https://www.figma.com/design/GPBxS1v0MsbziIaJf0zoRg/Gym-Decoded?node-id=199-486' },
  },
  argTypes: {
    kind: { control: 'inline-radio', options: ['checkbox', 'radio'] },
  },
  args: { kind: 'checkbox', label: 'Název možnosti', modelValue: false, 'onUpdate:modelValue': fn() },
  decorators: [() => ({ template: '<div style="width: 345px"><story /></div>' })],
} satisfies Meta<typeof OnboardingOption>

export default meta
type Story = StoryObj<typeof meta>

const PRIMARY = 'rgb(1, 103, 238)'

export const Checkbox: Story = {
  args: { kind: 'checkbox' },
  play: async ({ canvas, canvasElement, userEvent, args }) => {
    const input = canvas.getByRole('checkbox', { name: 'Název možnosti' })
    await expect(input).not.toBeChecked()
    const card = canvasElement.querySelector<HTMLElement>('.onboarding-option')!
    await expect(getComputedStyle(card).backgroundColor).toBe('rgb(248, 249, 252)')
    await expect(card.getBoundingClientRect().height).toBe(60)
    await expect(canvasElement.querySelector('.onboarding-option__check')).toBeNull()
    await expect(canvas.queryByText('Doplňující popis možnosti.')).toBeNull()
    await userEvent.click(canvas.getByText('Název možnosti'))
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith(true)
  },
}

export const CheckboxChecked: Story = {
  args: { kind: 'checkbox', label: 'Nabrat svaly', modelValue: true },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('checkbox', { name: 'Nabrat svaly' })).toBeChecked()
    const control = canvasElement.querySelector<HTMLElement>('.onboarding-option__control')!
    await expect(getComputedStyle(control).backgroundColor).toBe(PRIMARY)
    await expect(canvasElement.querySelector('.onboarding-option__check')).toBeInTheDocument()
  },
}

export const Radio: Story = {
  args: { kind: 'radio' },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('radio', { name: 'Název možnosti' })).not.toBeChecked()
    const control = canvasElement.querySelector<HTMLElement>('.onboarding-option__control')!
    await expect(getComputedStyle(control).borderTopLeftRadius).toBe('50%')
    await expect(getComputedStyle(control, '::after').content).toBe('none')
  },
}

export const RadioChecked: Story = {
  args: {
    kind: 'radio',
    label: 'Lehce aktivní',
    description: 'Část dne stojíš nebo chodíš.',
    showDescription: true,
    modelValue: true,
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByRole('radio', { name: /Lehce aktivní/ })).toBeChecked()
    const description = canvas.getByText('Část dne stojíš nebo chodíš.')
    await expect(getComputedStyle(description).color).toBe('rgb(118, 129, 152)')
    const control = canvasElement.querySelector<HTMLElement>('.onboarding-option__control')!
    await expect(getComputedStyle(control, '::after').backgroundColor).toBe(PRIMARY)
    await expect(canvasElement.querySelector('.onboarding-option__check')).toBeNull()
  },
}

export const ToggleCheckbox: Story = {
  render: (args) => ({
    components: { OnboardingOption },
    setup: () => {
      const goals = ref({ muscle: false, weight: true })
      return { args, goals }
    },
    template: `
      <div style="display: flex; flex-direction: column; gap: 16px;">
        <OnboardingOption v-bind="args" v-model="goals.muscle" label="Nabrat svaly" />
        <OnboardingOption v-model="goals.weight" label="Zhubnout" />
        <p data-testid="state">{{ goals.muscle }} {{ goals.weight }}</p>
      </div>`,
  }),
  play: async ({ canvas, userEvent, args }) => {
    const muscle = canvas.getByRole('checkbox', { name: 'Nabrat svaly' })
    await userEvent.click(muscle)
    await expect(muscle).toBeChecked()
    await expect(args['onUpdate:modelValue']).toHaveBeenCalledWith(true)
    await expect(canvas.getByTestId('state')).toHaveTextContent('true true')

    await userEvent.keyboard(' ')
    await expect(muscle).not.toBeChecked()
    await expect(canvas.getByTestId('state')).toHaveTextContent('false true')
  },
}

export const RadioGroup: Story = {
  render: () => ({
    components: { OnboardingOption },
    setup: () => {
      const activity = ref('light')
      const options = [
        { value: 'sedentary', label: 'Sedavé zaměstnání', description: 'Většinu dne sedíš.' },
        { value: 'light', label: 'Lehce aktivní', description: 'Část dne stojíš nebo chodíš.' },
        { value: 'active', label: 'Aktivní', description: 'Většinu dne jsi v pohybu.' },
      ]
      return { activity, options }
    },
    template: `
      <div role="radiogroup" aria-label="Úroveň aktivity" style="display: flex; flex-direction: column; gap: 16px;">
        <OnboardingOption
          v-for="o in options"
          :key="o.value"
          kind="radio"
          name="activity"
          :value="o.value"
          :label="o.label"
          :description="o.description"
          show-description
          :model-value="activity === o.value"
          @update:model-value="activity = o.value"
        />
        <p data-testid="activity">{{ activity }}</p>
      </div>`,
  }),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('radio', { name: /Lehce aktivní/ })).toBeChecked()
    const active = canvas.getByRole('radio', { name: /^Aktivní/ })
    await userEvent.click(active)
    await expect(active).toBeChecked()
    await expect(canvas.getByRole('radio', { name: /Lehce aktivní/ })).not.toBeChecked()
    await expect(canvas.getByTestId('activity')).toHaveTextContent('active')

    await userEvent.keyboard('{ArrowUp}')
    await expect(canvas.getByRole('radio', { name: /Lehce aktivní/ })).toBeChecked()
    await expect(canvas.getByTestId('activity')).toHaveTextContent('light')
  },
}
