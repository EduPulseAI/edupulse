'use server';

import { getOptions, writeOptions } from './options';
import {
  type GetOptionsRequest,
  type WriteOptionsRequest,
} from '../types/options';

/**
 * [get-options]
 * next-feature@0.2.4
 * December 30th 2026, 10:56:26 pm
 */
export async function getOptionsAction(options: GetOptionsRequest) {
  return getOptions(options);
}

/**
 * [write-options]
 * next-feature@0.2.4
 * December 30th 2026, 10:56:31 pm
 */
export async function writeOptionsAction(options: WriteOptionsRequest) {
  return writeOptions(options);
}
