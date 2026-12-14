/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   index.ts                                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 00:00:00 by dlesieur          #+#    #+#             */
/*   Updated: 2026/12/14 00:00:00 by dlesieur         ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */
export { MAX_URL, isBrowsableUrl, normalizeBrowserUrl, readAddress } from "./browserUrl";
export type { AddressReading, AddressRefusal } from "./browserUrl";
export { isPrivateAddress } from "./privateAddress";
export { DEFAULT_SEARCH_TEMPLATE, fillSearchTemplate, isSearchTemplate } from "./searchTemplate";
