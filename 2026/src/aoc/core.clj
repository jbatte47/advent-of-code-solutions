(ns aoc.core
  (:require [aoc.day-01 :as day-01]
            [aoc.day-02 :as day-02]
            [aoc.day-03 :as day-03]
            [aoc.day-04 :as day-04]
            [aoc.day-05 :as day-05]
            [clojure.java.io :as io]))

(defn- parse-args [args]
  (into {} (map vec (partition 2 args))))

(defn- solve [day part raw-input]
  (case [day part]
    ["1" "1"] (day-01/part-1 raw-input)
    ["1" "2"] (day-01/part-2 raw-input)
    ["2" "1"] (day-02/part-1 raw-input)
    ["2" "2"] (day-02/part-2 raw-input)
    ["3" "1"] (day-03/part-1 raw-input)
    ["3" "2"] (day-03/part-2 raw-input)
    ["4" "1"] (day-04/part-1 raw-input)
    ["4" "2"] (day-04/part-2 raw-input)
    ["5" "1"] (day-05/part-1 raw-input)
    ["5" "2"] (day-05/part-2 raw-input)
    (throw (ex-info (str "No solution configured for day " day ", part " part)
                    {:day day :part part}))))

(defn -main [& args]
  (let [{day "--day" part "--part" input "--input"} (parse-args args)]
    (when-not (and day part input)
      (binding [*out* *err*]
        (println "Usage: clojure -M:run --day <1-25> --part <1|2> --input <path>"))
      (System/exit 2))
    (let [file (io/file input)]
      (when-not (.isFile file)
        (binding [*out* *err*]
          (println (str "Input file not found: " input)))
        (System/exit 2))
      (prn (solve day part (slurp file))))))
