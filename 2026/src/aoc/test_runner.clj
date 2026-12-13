(ns aoc.test-runner
  (:require [clojure.test :as test]))

(defn -main [day]
  (let [day-number (Integer/parseInt day)
        test-namespace (symbol (format "aoc.day-%02d-test" day-number))]
    (require test-namespace)
    (let [{:keys [fail error]} (test/run-tests test-namespace)]
      (when (pos? (+ fail error))
        (System/exit 1)))))
