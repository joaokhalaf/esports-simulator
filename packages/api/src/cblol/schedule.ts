export function cblolPollInterval(now: Date) {
	return now >= new Date("2027-01-23T00:00:00Z") &&
		now <= new Date("2027-03-16T00:00:00Z")
		? 5 * 60_000
		: 6 * 60 * 60_000;
}
