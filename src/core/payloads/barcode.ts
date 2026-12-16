import { BARCODES, BarcodeError, type BarcodeKind, completeNumber } from '../barcode'
import { FieldError, type PayloadType, required } from './types'

export const BARCODE_LABELS: Record<BarcodeKind, string> = {
  ean13: 'EAN-13 (bolti termék)',
  ean8: 'EAN-8 (kis méretű termék)',
  upca: 'UPC-A (USA, Kanada)',
  itf14: 'ITF-14 (karton)',
}

export const barcodeKind = (value: string | undefined): BarcodeKind =>
  BARCODES.find((kind) => kind === value) ?? 'ean13'

export const barcode: PayloadType = {
  id: 'barcode',
  label: 'Vonalkód',
  plain: true,
  fields: [
    {
      name: 'kind',
      label: 'Fajta',
      type: 'select',
      initial: 'ean13',
      options: BARCODES.map((value) => ({ value, label: BARCODE_LABELS[value] })),
    },
    {
      name: 'number',
      label: 'Szám',
      inputMode: 'numeric',
      placeholder: '599123456789',
      required: true,
    },
  ],
  barcode: (values) => barcodeKind(values.kind),
  build(values) {
    const number = required(values, 'number', 'Írd be a számot.')
    try {
      return completeNumber(barcodeKind(values.kind), number)
    } catch (error) {
      if (!(error instanceof BarcodeError)) throw error
      throw new FieldError('number', error.message)
    }
  },
  name: (values) => `Vonalkód ${values.number?.trim() ?? ''}`,
}
