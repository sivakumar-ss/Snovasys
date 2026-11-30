package com.seatlock.common.api;

import java.util.List;
import java.util.function.Function;

import org.springframework.data.domain.Page;

/**
 * Serializable page envelope that keeps the public API decoupled from Spring's
 * {@link Page} implementation details.
 */
public record PageResponse<T>(
		List<T> content,
		int page,
		int size,
		long totalElements,
		int totalPages,
		boolean first,
		boolean last) {

	public static <T> PageResponse<T> from(Page<T> source) {
		return new PageResponse<>(
				source.getContent(),
				source.getNumber(),
				source.getSize(),
				source.getTotalElements(),
				source.getTotalPages(),
				source.isFirst(),
				source.isLast());
	}

	public static <S, T> PageResponse<T> from(Page<S> source, Function<S, T> mapper) {
		return from(source.map(mapper));
	}

	public static <T> PageResponse<T> empty(int page, int size) {
		return new PageResponse<>(List.of(), page, size, 0, 0, true, true);
	}
}
