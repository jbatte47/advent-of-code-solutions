(ns aoc.day-01
  (:require [clojure.string :as str]))

(defn- sort-by-val [sort-desc coll]
  (if sort-desc
    (sort-by val > coll)
    (sort-by val < coll)))

(defn part-1 [raw-input]
  (->> (str/split-lines raw-input)
       (map parse-long)
       frequencies
       (sort-by-val true)
       keys
       (take 3)
       (apply *)))

(defn part-2 [raw-input]
  (->> (str/split-lines raw-input)
       (map parse-long)
       frequencies
       (sort-by-val false)
       keys
       (take 3)
       (apply *)))
